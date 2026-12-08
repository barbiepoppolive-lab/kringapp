# Lucky card fix (8 Dec)

Cause: round-2 (ab92728) hid a parrot until its sprite strip is in LOADED, but preloadLuck only ran when the card opened un-picked. Any revisit/collected state (goal in localStorage) never preloaded, so 0 parrots. Also: the goal lived only in localStorage and "Change goal" allowed re-pick/second dye; server flip is already once per Bangkok day.

Fix: preload always; lockedGoal() once-per-day lock (no chips/Change goal), collected state replaces CTA; m330 (not applied) stores the goal server-side.
