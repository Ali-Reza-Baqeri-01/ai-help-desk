import Link from "next/link";
import { checkSystem, draftUpdate, markAsFixed, reopenIncident } from "@/app/actions";
import { ActionButton } from "@/components/action-button";
import { SystemFrame } from "@/components/system-frame";
import { Badge, PageHeader, textLink } from "@/components/ui";
import { getSystems } from "@/lib/desk";
import { firstName, joinNames } from "@/lib/rules";
import { when } from "@/lib/time";
import { getDesk } from "../data";

type System = ReturnType<typeof getSystems>[number];

export default async function SystemsPage({ searchParams }: PageProps<"/systems">) {
  const { show } = await searchParams;
  const systems = getSystems(await getDesk());
  const broken = systems.filter((system) => system.incident?.status === "open");
  const healthy = systems.filter((system) => system.incident?.status !== "open");

  return (
    <>
      <PageHeader title="Our systems" subtitle="The equipment our clients depend on" />
      <div className="flex-1 overflow-y-auto px-5 py-6">
        <div className="mx-auto max-w-205">
          <h2 className="mb-3.5 text-[17px] font-semibold">{broken.length ? "Needs attention" : "No problems right now"}</h2>
          <ul className="space-y-4">
            {broken.map((system) => <Problem key={system.id} system={system} isShown={show === system.id} />)}
          </ul>
          <h2 className="mt-9 mb-2 text-[17px] font-semibold">Working well</h2>
          <ul>
            {healthy.map((system) => <Healthy key={system.id} system={system} isShown={show === system.id} />)}
          </ul>
        </div>
      </div>
    </>
  );
}

function Problem({ system, isShown }: { system: System; isShown: boolean }) {
  const { cause, symptom, steps } = system.incident!;
  const names = joinNames(system.reportedBy.map((client) => firstName(client.name)));
  return (
    <SystemFrame isShown={isShown} className="rounded-[20px] border border-[#c9c9cf] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[17px] font-semibold">{system.name}</h3>
          <p className="text-sm text-soft">{system.does}. Checked at {when(system.lastCheckedAt, new Date())}</p>
        </div>
        <Badge>{cause ? "Cause found" : "Needs a check"}</Badge>
      </div>
      <p className="mt-3">{cause ?? symptom}</p>

      {cause && (
        <div className="mt-3.5 rounded-2xl bg-side px-4.5 py-3.5">
          <h4 className="text-sm text-soft">Steps to fix it</h4>
          <ol className="mt-1 list-decimal space-y-1 pl-5">{steps.map((step) => <li key={step}>{step}</li>)}</ol>
        </div>
      )}

      {system.reportedBy.length > 0 && (
        <p className="mt-5 flex flex-wrap gap-x-3.5 text-[15px] text-soft">
          Reported by
          {system.reportedBy.map((client) => (
            <Link key={client.ticketId} href={`/tickets/${client.ticketId}`} className={textLink}>{client.name}</Link>
          ))}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        {cause && names && !system.draftsReady && (
          <ActionButton look="dark" action={draftUpdate.bind(null, system.id)} label={`Draft a message to ${names}`} busyLabel="Preparing drafts…" />
        )}
        <ActionButton action={checkSystem.bind(null, system.id)} label={cause ? "Check again" : "Check now"} busyLabel="Checking…" name={`Check ${system.name}`} />
        {cause && <ActionButton action={markAsFixed.bind(null, system.id)} label="Mark as fixed" name={`Mark ${system.name} as fixed`} />}
      </div>
      {system.draftsReady && (
        <p role="status" className="mt-3 text-[15px]">The drafts are ready. Open each chat above to read and send them.</p>
      )}
    </SystemFrame>
  );
}

function Healthy({ system, isShown }: { system: System; isShown: boolean }) {
  const { incident } = system;
  const now = new Date();
  return (
    <SystemFrame isShown={isShown} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-transparent px-3 py-2.5">
      <div className="min-w-50 flex-1">
        <h3 className="font-semibold">{system.name}</h3>
        <p className="text-sm text-soft">
          {system.does}. {incident?.fixedAt ? `Fixed at ${when(incident.fixedAt, now)}` : system.note}
        </p>
      </div>
      <span className="text-sm text-soft">Checked at {when(system.lastCheckedAt, now)}</span>
      {incident ? (
        <ActionButton action={reopenIncident.bind(null, system.id)} label="Not fixed" name={`${system.name} is not fixed`} />
      ) : (
        <ActionButton action={checkSystem.bind(null, system.id)} label="Check now" busyLabel="Checking…" name={`Check ${system.name}`} />
      )}
    </SystemFrame>
  );
}
