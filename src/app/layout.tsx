import type { Metadata } from 'next';
import { Archivo } from 'next/font/google';
import type { ReactNode } from 'react';
import { Sidebar } from '@/components/shell/Sidebar';
import styles from '@/components/shell/Shell.module.css';
import './globals.css';

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo' });

export const metadata: Metadata = {
  title: { default: 'Process board', template: '%s · Process board' },
  description: 'Map how work gets done and find where automation could help.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body>
        <a href="#content" className={`btn ${styles.skip}`}>
          Skip to content
        </a>
        <div className={styles.shell}>
          <Sidebar />
          <main id="content" tabIndex={-1} className={styles.content}>
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
