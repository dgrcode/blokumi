'use client';

import { Component } from 'react';
import { redirect } from 'next/navigation';
import { NOT_AUTHORIZED } from '@/lib/errors';

type Props = {
  children: React.ReactNode;
};

export default class ErrorBoundary extends Component<Props> {
  constructor(props: Props) {
    super(props);
  }

  componentDidCatch(error: Error) {
    switch (error) {
      case NOT_AUTHORIZED:
        throw redirect('/404');

      default:
        console.log({ error });
    }
  }

  render() {
    return this.props.children;
  }
}
