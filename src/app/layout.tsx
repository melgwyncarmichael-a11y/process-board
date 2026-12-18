import type { Metadata } from 'next';
import { Archivo } from 'next/font/google';
import type { ReactNode } from 'react';
import { PersonSwitcher } from '@/components/shell/PersonSwitcher';
import { Sidebar } from '@/components/shell/Sidebar';
import styles from '@/components/shell/Shell.module.css';
import { COMPANY } from '@/server/sample-data';
import { demoRolesEnabled, getViewer } from '@/server/viewer';
import './globals.css';

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo' });

export const metadata: Metadata = {
  title: { default: 'Process board', template: '%s · Process board' },
  description: 'Map how work gets done and find where automation could help.',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { id, name, job } = await getViewer();
  return (
    <html lang="en" className={archivo.variable}>
      <body>
        <a href="#content" className={`btn ${styles.skip}`}>
          Skip to content
        </a>
        <div className={styles.shell}>
          <Sidebar
            company={COMPANY}
            viewer={{ name, job }}
            switcher={demoRolesEnabled() ? <PersonSwitcher currentId={id} /> : undefined}
          />
          <main id="content" tabIndex={-1} className={styles.content}>
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
