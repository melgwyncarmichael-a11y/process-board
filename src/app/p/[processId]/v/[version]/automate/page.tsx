import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHeading } from '@/components/PageHeading';
import { ProcessFrame } from '@/components/process/ProcessFrame';
import { canOpenAutomate } from '@/lib/automate';
import { processMetadata } from '@/server/process-title';

export async function generateMetadata({ params }: PageProps<'/p/[processId]/v/[version]/automate'>) {
  const { processId, version } = await params;
  return processMetadata(processId, 'Automate', version);
}

export default async function AutomatePage({ params }: PageProps<'/p/[processId]/v/[version]/automate'>) {
  const { processId, version } = await params;
  return (
    <ProcessFrame processId={processId} viewing="automate">
      {(p) => {
        const v = p.version;
        if (!v || version !== String(v.number)) notFound();
        return (
          <>
            <PageHeading title="Where automation could fit" />
            {canOpenAutomate(p, v.number) ? (
              <p>This page is coming soon.</p>
            ) : (
              <>
                <p>Automation ideas open once version {v.number} is approved.</p>
                <p>
                  {v.verified < v.verifiers
                    ? `Waiting for verification: ${v.verified} of ${v.verifiers} people done.`
                    : `Waiting for ${p.approver ?? 'an approver'}.`}
                </p>
                <div>
                  <Link href={`/p/${p.id}`} className="btn">
                    Go to {p.name}
                  </Link>
                </div>
              </>
            )}
          </>
        );
      }}
    </ProcessFrame>
  );
}
