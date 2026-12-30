import { useState } from 'react';
import { Directory, File } from 'expo-file-system';
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react-native';
import { Alert } from 'react-native';
import { ZodError } from 'zod';
import { APP_NAME } from '@workspace/shared/constants';
import { toLocalDateKey } from '@/lib/local-date';
import { posthog } from '@/lib/posthog';
import { SettingsGroup, SettingsRow } from '@/components/core';
import { Icon } from '@/components/ui/icon';
import { db } from '@/db';
import { selectMissingRecords } from '@/db/queries/account-records';
import { usePendingEntries } from '@/features/log-food/pending-entries-store';
import {
  collectData,
  hasRecords,
  importData,
  parseDataFile,
  recordTotals,
  serializeDataFile,
  type DataFile,
} from './data-file';

const dataFileType = 'application/json';

const exportDateFormat = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
});

/** Opens the folder picker. Returns null when the user cancels. */
async function pickFolder(): Promise<Directory | null> {
  try {
    return await Directory.pickDirectoryAsync();
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_PICKER_CANCELLED') {
      return null;
    }
    throw error;
  }
}

async function exportToFolder(userId: string) {
  const folder = await pickFolder();
  if (!folder) return;

  const now = new Date();
  const { data, unreadPhotos } = await collectData(db, userId, now);
  const file = folder.createFile(
    `${APP_NAME.toLowerCase()}-${toLocalDateKey(now)}.json`,
    dataFileType
  );
  try {
    await file.write(serializeDataFile(data));
  } catch (error) {
    file.delete();
    throw error;
  }

  const photoCount = Object.keys(data.photos).length;
  const pendingMeals = usePendingEntries
    .getState()
    .entries.filter(entry => entry.userId === userId).length;
  Alert.alert(
    'Data exported',
    [
      `The file has ${recordTotals(data.records)}, with ${photoCount} ${photoCount === 1 ? 'photo' : 'photos'}. It is not encrypted, so keep it in a private place.`,
      unreadPhotos > 0
        ? `Photos that could not be read and are not in the file: ${unreadPhotos}.`
        : '',
      pendingMeals > 0
        ? `Meals that are not saved yet and are not in the file: ${pendingMeals}.`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n')
  );
}

/** Opens the file picker and reads the data file. Returns null when the user cancels. */
async function pickDataFile(): Promise<DataFile | null> {
  const picked = await File.pickFileAsync({ mimeTypes: dataFileType });
  if (picked.canceled) return null;
  return parseDataFile(await picked.result.text());
}

function confirmImport(data: DataFile, userId: string) {
  const missing = selectMissingRecords(db, userId, data.records);
  const content = `The file is from ${exportDateFormat.format(data.exportedAt)} and has ${recordTotals(data.records)}.`;
  if (!hasRecords(missing)) {
    Alert.alert('Nothing to import', `${content} You already have all of it.`);
    return;
  }

  Alert.alert(
    'Import this data?',
    `${content}\n\nThe import adds what you do not have: ${recordTotals(missing)}. Your current data does not change.`,
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Import',
        onPress: () => {
          try {
            const added = importData(db, userId, data);
            Alert.alert('Data imported', `Added ${recordTotals(added)}.`);
          } catch (error) {
            posthog.captureException(error, { feature: 'data_import' });
            Alert.alert(
              'Data not imported',
              'The file has data that the app cannot save. Your current data did not change.'
            );
          }
        },
      },
    ]
  );
}

/** The settings rows that export the data of an account to a file and import it. */
export function DataSettingsGroup({ userId }: { userId: string }) {
  const [running, setRunning] = useState<'export' | 'import'>();

  const handleExport = async () => {
    if (running) return;
    setRunning('export');
    try {
      await exportToFolder(userId);
    } catch (error) {
      posthog.captureException(error, { feature: 'data_export' });
      Alert.alert(
        'Data not exported',
        'The file could not be saved. Try again with a different folder.'
      );
    } finally {
      setRunning(undefined);
    }
  };

  const handleImport = async () => {
    if (running) return;
    setRunning('import');
    try {
      const data = await pickDataFile();
      if (data) confirmImport(data, userId);
    } catch (error) {
      const isOtherFile =
        error instanceof SyntaxError || error instanceof ZodError;
      if (!isOtherFile) {
        posthog.captureException(error, { feature: 'data_import' });
      }
      Alert.alert(
        'File not read',
        `Choose a file that ${APP_NAME} exported. A file from a newer version needs an app update.`
      );
    } finally {
      setRunning(undefined);
    }
  };

  return (
    <SettingsGroup label='Data'>
      <SettingsRow
        icon={<Icon as={ArrowUpFromLine} className='text-info size-5' />}
        title='Export data'
        value={running === 'export' ? 'Exporting…' : undefined}
        onPress={handleExport}
        testID='settings-export-data'
      />
      <SettingsRow
        icon={<Icon as={ArrowDownToLine} className='text-success size-5' />}
        title='Import data'
        value={running === 'import' ? 'Reading…' : undefined}
        onPress={handleImport}
        testID='settings-import-data'
      />
    </SettingsGroup>
  );
}
