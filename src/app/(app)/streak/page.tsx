import { cookies } from "next/headers";
import { Sprout } from "lucide-react";
import { BadgeGrid } from "@/components/streak/badge-grid";
import { BestStreakCard } from "@/components/streak/best-streak-card";
import { CurrentStreakCard } from "@/components/streak/current-streak-card";
import { JourneyCard } from "@/components/streak/journey-card";
import { MilestoneList } from "@/components/streak/milestone-list";
import { MilestoneShareCard } from "@/components/streak/milestone-share-card";
import { StreakCalendar } from "@/components/streak/streak-calendar";
import { StreakHistory } from "@/components/streak/streak-history";
import { todayIn } from "@/lib/dates";
import { requireProfile } from "@/lib/profile";
import { freshStartMessage, isFreshStart, journeyBadges } from "@/lib/streak/journey";
import { DISMISS_COOKIE, milestoneToOffer } from "@/lib/streak/milestone-offer";
import { countCheckIns, loadJourney, loadCheckInResults, loadMilestonePostTimes } from "@/lib/streak/queries";
import { latestMilestone, monthBounds, resolveMonth } from "@/lib/streak/streak";

export const metadata = { title: "Your progress · Connection" };

export default async function StreakPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { supabase, user, profile, recovery } = await requireProfile();
  const today = todayIn(profile.timezone);
  const month = resolveMonth((await searchParams).month, today);
  const { first, last } = monthBounds(month);

  const [journey, cleanByDate, checkInCount] = await Promise.all([
    loadJourney(supabase, user.id, recovery, today),
    loadCheckInResults(supabase, user.id, first, last),
    countCheckIns(supabase, user.id),
  ]);
  const { current, best, streakStart } = journey;
  const latest = latestMilestone(current);
  const sharedPostTimes = latest === null ? [] : await loadMilestonePostTimes(supabase, user.id, latest);

  const offer = milestoneToOffer({
    userId: user.id,
    streak: current,
    streakStart,
    timeZone: profile.timezone,
    sharedPostTimes,
    dismissed: (await cookies()).get(DISMISS_COOKIE)?.value,
  });

  const freshStart = isFreshStart(journey.lastFall, today);
  const journeyCard = (
    <JourneyCard
      journeyDays={journey.journeyDays}
      totalCleanDays={journey.totalCleanDays}
      totalCheckIns={checkInCount}
    />
  );
  const currentCard = <CurrentStreakCard streak={current} streakStart={streakStart} />;
  const bestCard = <BestStreakCard current={current} best={best} />;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Your progress</h1>
      {freshStart && (
        <div data-testid="fresh-start" className="flex items-start gap-3 rounded-xl bg-accent p-4 text-sm text-accent-foreground">
          <Sprout className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <p>{freshStartMessage(journey.journeyDays)}</p>
        </div>
      )}
      {freshStart ? (
        <>
          {journeyCard}
          {bestCard}
          {currentCard}
        </>
      ) : (
        <>
          {journeyCard}
          {currentCard}
          {bestCard}
        </>
      )}
      {offer && <MilestoneShareCard key={`${streakStart}:${offer.days}`} days={offer.days} shared={offer.shared} />}
      <StreakHistory history={journey.history} best={best} />
      <BadgeGrid badges={journeyBadges(journey.journeyDays, checkInCount)} />
      <MilestoneList streak={current} />
      <StreakCalendar month={month} today={today} cleanByDate={cleanByDate} />
    </div>
  );
}
