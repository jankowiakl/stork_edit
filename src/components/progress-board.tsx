import type { Individual } from "@/lib/types";

export function ProgressBoard({
  individuals,
  onFilter,
  onContinue,
}: {
  individuals: Individual[];
  onFilter: (birdId: string, status: string) => void;
  onContinue: (birdId: string) => void;
}) {
  const totals = individuals.reduce(
    (acc, i) => {
      acc.all += i.photoCount;
      acc.done += i.doneCount;
      acc.draft += i.draftCount;
      acc.unstarted += i.unstartedCount;
      acc.rejected += i.rejectedCount;
      acc.interesting += i.interestingCount;
      return acc;
    },
    { all: 0, done: 0, draft: 0, unstarted: 0, rejected: 0, interesting: 0 },
  );
  const pct = totals.all ? Math.round((totals.done / totals.all) * 100) : 0;

  return (
    <div className="progressView">
      <div className="progressHero">
        <div>
          <div className="muted">Postęp całego projektu</div>
          <div className="heroPct">{pct}%</div>
        </div>
        <div className="heroStats">
          <button type="button" onClick={() => onFilter("", "all")}>
            Wszystkie {totals.all}
          </button>
          <button type="button" onClick={() => onFilter("", "done")}>
            Wykonane {totals.done}
          </button>
          <button type="button" onClick={() => onFilter("", "draft")}>
            Szkice {totals.draft}
          </button>
          <button type="button" onClick={() => onFilter("", "unstarted")}>
            Niewykonane {totals.unstarted}
          </button>
          <button type="button" onClick={() => onFilter("", "rejected")}>
            Odrzucone {totals.rejected}
          </button>
          <button type="button" onClick={() => onFilter("", "interesting")}>
            Ciekawe {totals.interesting}
          </button>
        </div>
      </div>
      <div className="progressGrid">
        {individuals.map((bird) => {
          const p = bird.photoCount ? Math.round((bird.doneCount / bird.photoCount) * 100) : 0;
          return (
            <article key={bird.id} className="progressCard">
              <header>
                <strong>{bird.id}</strong>
                <span>{bird.ring || "—"} · {bird.sex || "?"} · {bird.site || ""}</span>
              </header>
              <div className="bar">
                <span style={{ width: `${p}%` }} />
              </div>
              <div className="progressCounts">
                <button type="button" onClick={() => onFilter(bird.id, "all")}>
                  Wszystkie {bird.photoCount}
                </button>
                <button type="button" onClick={() => onFilter(bird.id, "done")}>
                  Wykonane {bird.doneCount}
                </button>
                <button type="button" onClick={() => onFilter(bird.id, "draft")}>
                  Szkice {bird.draftCount}
                </button>
                <button type="button" onClick={() => onFilter(bird.id, "unstarted")}>
                  Niewykonane {bird.unstartedCount}
                </button>
                <button type="button" onClick={() => onFilter(bird.id, "rejected")}>
                  Odrzucone {bird.rejectedCount}
                </button>
              </div>
              <button type="button" className="continueBtn" onClick={() => onContinue(bird.id)} disabled={!bird.unstartedCount && !bird.draftCount}>
                Kontynuuj od pierwszego niewykonanego
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
