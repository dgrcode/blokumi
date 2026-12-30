import {
  deleteUnusedPendingPhotos,
  entryPhotoResize,
  entryPhotoSide,
  keepParsePhoto,
  maxParsePhotoSide,
  moveToPendingPhotos,
  parsePhotoResize,
  readEntryPhoto,
  type ParsePhoto,
} from '../parse-photo';

/** The files that the fake file system holds, by uri. */
const mockFiles = new Map<string, { content: string; encoding?: string }>();
/** The size of each photo that the fake image library opens. */
let mockPhotoSize = { width: 0, height: 0 };
/** The error that the next write throws after it wrote part of the file. */
let mockWriteError: Error | undefined;

jest.mock('expo-file-system', () => {
  const uriOf = (parts: (string | { uri: string })[]) =>
    parts.map(part => (typeof part === 'string' ? part : part.uri)).join('/');

  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = uriOf(parts);
    }
    get name() {
      return this.uri.split('/').at(-1);
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    async base64() {
      return mockFiles.get(this.uri)?.content;
    }
    writeSync(content: string, options?: { encoding?: string }) {
      if (mockWriteError) {
        mockFiles.set(this.uri, { content: content.slice(0, 3) });
        throw mockWriteError;
      }
      mockFiles.set(this.uri, { content, encoding: options?.encoding });
    }
    delete() {
      mockFiles.delete(this.uri);
    }
    moveSync(directory: { uri: string }) {
      const file = mockFiles.get(this.uri);
      if (!file) throw new Error(`No file at ${this.uri}`);
      mockFiles.delete(this.uri);
      this.uri = `${directory.uri}/${this.name}`;
      mockFiles.set(this.uri, file);
    }
  }

  class Directory {
    uri: string;
    exists = true;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = uriOf(parts);
    }
    create() {}
    list() {
      return [...mockFiles.keys()]
        .filter(uri => uri.startsWith(`${this.uri}/`))
        .map(uri => new File(uri));
    }
  }

  return { File, Directory, Paths: { document: { uri: 'file:///documents' } } };
});
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: (uri: string) => {
      if (!mockFiles.has(uri)) throw new Error(`No file at ${uri}`);
      let resized = '';
      return {
        resize(size: object) {
          resized = JSON.stringify(size);
        },
        renderAsync: async () => ({
          ...mockPhotoSize,
          release() {},
          saveAsync: async () => {
            mockFiles.set('file:///cache/small.jpg', { content: resized });
            return { uri: 'file:///cache/small.jpg', base64: resized };
          },
        }),
      };
    },
  },
}));
jest.mock('expo-image-picker', () => ({}));

describe('parsePhotoResize', () => {
  it('leaves a photo that is small enough', () => {
    expect(parsePhotoResize({ width: 1200, height: 900 })).toBeUndefined();
    expect(
      parsePhotoResize({ width: maxParsePhotoSide, height: maxParsePhotoSide })
    ).toBeUndefined();
  });

  it('brings the longest side down to the limit', () => {
    expect(parsePhotoResize({ width: 4032, height: 3024 })).toEqual({
      width: maxParsePhotoSide,
    });
    expect(parsePhotoResize({ width: 3024, height: 4032 })).toEqual({
      height: maxParsePhotoSide,
    });
  });
});

describe('entryPhotoResize', () => {
  it('leaves a photo that is small enough', () => {
    expect(entryPhotoResize({ width: 300, height: 100 })).toBeUndefined();
    expect(
      entryPhotoResize({ width: entryPhotoSide, height: entryPhotoSide })
    ).toBeUndefined();
  });

  it('brings the shortest side down to the limit', () => {
    expect(entryPhotoResize({ width: 1536, height: 1152 })).toEqual({
      height: entryPhotoSide,
    });
    expect(entryPhotoResize({ width: 1152, height: 1536 })).toEqual({
      width: entryPhotoSide,
    });
  });
});

describe('keepParsePhoto', () => {
  const photo: ParsePhoto = {
    uri: 'file:///cache/ImageManipulator/abc.jpg',
    entryPhotoBase64: 'small',
  };

  beforeEach(() => {
    mockFiles.clear();
    mockWriteError = undefined;
  });

  it('writes the small photo to the entry photos and returns its uri', () => {
    const uri = keepParsePhoto(photo);

    expect(uri).toBe('file:///documents/entry-photos/abc.jpg');
    expect(mockFiles.get(uri)).toEqual({
      content: 'small',
      encoding: 'base64',
    });
  });

  it('does not need the cached photo file', () => {
    expect(mockFiles.has(photo.uri)).toBe(false);

    expect(() => keepParsePhoto(photo)).not.toThrow();
  });

  it('throws and leaves no file when the write fails', () => {
    mockWriteError = new Error('ENOSPC: no space left on device');

    expect(() => keepParsePhoto(photo)).toThrow('ENOSPC');
    expect(mockFiles.size).toBe(0);
  });
});

describe('moveToPendingPhotos', () => {
  const photo: ParsePhoto = {
    uri: 'file:///cache/ImageManipulator/abc.jpg',
    entryPhotoBase64: 'small',
  };

  beforeEach(() => {
    mockFiles.clear();
    mockFiles.set(photo.uri, { content: 'large' });
  });

  it('moves the photo file to the pending photos', () => {
    const moved = moveToPendingPhotos(photo);

    expect(moved).toEqual({
      uri: 'file:///documents/pending-entry-photos/abc.jpg',
      entryPhotoBase64: 'small',
    });
    expect(mockFiles.has(photo.uri)).toBe(false);
    expect(mockFiles.get(moved.uri)).toEqual({ content: 'large' });
  });

  it('leaves a photo that is already there', () => {
    const moved = moveToPendingPhotos(photo);

    expect(moveToPendingPhotos(moved)).toBe(moved);
    expect(mockFiles.get(moved.uri)).toEqual({ content: 'large' });
  });
});

describe('deleteUnusedPendingPhotos', () => {
  const folder = 'file:///documents/pending-entry-photos';

  beforeEach(() => {
    mockFiles.clear();
    mockFiles.set(`${folder}/a.jpg`, { content: 'a' });
    mockFiles.set(`${folder}/b.jpg`, { content: 'b' });
    mockFiles.set('file:///documents/entry-photos/a.jpg', { content: 'a' });
  });

  it('deletes only the pending photos that are not used, by file name', () => {
    deleteUnusedPendingPhotos([
      { uri: 'file:///other/form/of/the/path/b.jpg', entryPhotoBase64: '' },
    ]);

    expect([...mockFiles.keys()]).toEqual([
      `${folder}/b.jpg`,
      'file:///documents/entry-photos/a.jpg',
    ]);
  });
});

describe('readEntryPhoto', () => {
  const uri = 'file:///documents/entry-photos/abc.jpg';

  beforeEach(() => {
    mockFiles.clear();
    mockFiles.set(uri, { content: 'original' });
  });

  it('returns a small photo as it is', async () => {
    mockPhotoSize = { width: 170, height: entryPhotoSide };

    expect(await readEntryPhoto(uri)).toBe('original');
  });

  it('returns a large photo smaller, and changes no file', async () => {
    mockPhotoSize = { width: 1536, height: 1152 };

    expect(await readEntryPhoto(uri)).toBe(
      JSON.stringify({ height: entryPhotoSide })
    );
    expect([...mockFiles]).toEqual([[uri, { content: 'original' }]]);
  });

  it('throws when the file is missing', async () => {
    mockFiles.clear();

    await expect(readEntryPhoto(uri)).rejects.toThrow();
  });
});
