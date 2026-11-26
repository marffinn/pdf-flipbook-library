/**
 * Capability keys for seams that exist between engine objects and nowhere else.
 *
 * `PageFlip`, `Render`, `UI` and `PageCollection` have to call into one
 * another, and TypeScript has no way to say "public to my siblings, closed to
 * the outside". `public` with an `@internal` tag is documentation, not a fence:
 * it survives into the emitted `.d.ts`, and a consumer reaching the object
 * through `getUI()` / `getRender()` / `getPageCollection()` can call it.
 *
 * THE STOPPING RULE. This module grew twice by finding "one more" seam of the
 * same shape, because nothing said where it ends. A member is symbol-keyed when
 * BOTH hold:
 *
 *   1. every caller is a sibling engine object — no consumer has a legitimate
 *      reason to call it; and
 *   2. an outside call can make a public getter LIE, or fabricate or suppress
 *      an event.
 *
 * Condition 2 is what distinguishes these from ordinary internals. `Render` has
 * thirteen untagged public mutators; calling `releasePages()` from outside
 * blanks the book, which is destructive but HONEST — every getter still reports
 * the truth, and no event is invented. Those stay public. The eight below can
 * each produce a book whose own getters contradict each other, which is the
 * failure a consumer cannot debug because the engine is lying to them.
 *
 * They are not a security boundary and this file does not claim otherwise:
 * `Object.getOwnPropertySymbols` still finds them. That is deliberate
 * reflection against an engine's internals, in the same class as writing to a
 * field TypeScript's `protected` erased. The point is that no ordinary use —
 * and no honest mistake — can reach them.
 *
 * They live in their own module because the alternative is a cycle: `PageFlip`
 * already imports from `Collection/PageCollection`, so a value import back the
 * other way would close the loop at runtime.
 *
 * @internal
 */
/** Seeds a replacement collection with the index the outgoing one reported. */
declare const INHERIT_PAGE_INDEX: unique symbol;
/** Dispatches `flip`. Emits only — it does not move the book. */
declare const EMIT_PAGE_INDEX: unique symbol;
/**
 * Commits a finished turn's page step. `Flip.animateFlippingTo`'s completion
 * seam (B5).
 *
 * The commit used to ride the PUBLIC `turnToNextPage`/`turnToPrevPage`, which
 * became impossible once those gained the instant-jump barrier: the barrier
 * refuses every turn request inside a jump's dispatch, and the settle's own
 * commit IS such a request — the public route would have refused the very
 * turn the settle exists to land. Meets the stopping rule: only `Flip` calls
 * it, and an outside call fabricates a `flip` event for a turn that never ran.
 */
declare const COMMIT_TURN: unique symbol;
/**
 * C7 — the load/attach wiring, closed off the public surface.
 *
 * These three were `public` with `@internal` JSDoc, and two of them named
 * types the barrel no longer exports (`UI`, `Render`, `PageCollection`) —
 * recreating in argument position the exact defect the barrel prune fixed in
 * return position. All three meet the stopping rule: every caller is the
 * engine itself (or a test through this module), and an outside call can
 * fabricate events or leave the facade describing a book that was never
 * loaded.
 */
declare const ATTACH_MODE: unique symbol;
declare const REPLACE_PAGES: unique symbol;
declare const GET_BLOCK: unique symbol;
/**
 * Announces a flipping-state change. `Flip.setState`'s seam.
 *
 * Public, it let a consumer announce a state the engine is not in — and
 * `UI.onPointerMove` reads that state to decide whether to `preventDefault()`,
 * so a spurious READ turns page scrolling back on in the middle of a turn.
 */
declare const EMIT_STATE: unique symbol;
/**
 * Announces fold progress during a USER_FOLD / FLIPPING turn. `Flip.do`'s seam.
 *
 * Takes primitives; payload allocation is gated on listeners inside PageFlip.
 * Meets the stopping rule: only `Flip` calls it, and an outside call fabricates
 * a `turnProgress` stream for a fold that never moved.
 */
declare const EMIT_TURN_PROGRESS: unique symbol;
/**
 * Adopts a new orientation. `Render.update`'s seam, called only after the
 * renderer has decided the orientation from the measured box.
 *
 * Public, it rebuilt the spreads and restyled the UI for an orientation the
 * renderer has NOT adopted, leaving `Render`, `UI` and `PageCollection`
 * disagreeing about how many leaves are on screen.
 */
declare const ADOPT_ORIENTATION: unique symbol;
/**
 * Settles an in-flight fold because the measured book box changed.
 *
 * `Render.update`'s seam, called only after `computeBounds` reports an
 * observed box that is not the one the current `FlipCalculation` was built
 * against. Public, it would let a consumer cancel a turn the renderer has not
 * actually remeasured — the same class of lie `ADOPT_ORIENTATION` exists to
 * prevent, on the other axis.
 *
 * The engine, not the renderer, owns `cancelAnimation()` + `abandon()`: Render
 * does not hold the flip controller.
 */
declare const INVALIDATE_FOLD_GEOMETRY: unique symbol;
/**
 * Seeds a FIRST load's baseline with the head of the spread the book is about
 * to open on.
 *
 * Distinct from {@link INHERIT_PAGE_INDEX}, which carries an outgoing
 * collection's index across a replacement verbatim — and must, because when an
 * orientation change re-canonicalises that index the head really has moved and
 * the guard is right to announce it. Canonicalising there would suppress a real
 * change; not canonicalising here fabricates one.
 *
 * The resolution has to happen inside the collection: the requested page is not
 * the head it lands on. In landscape, opening at page 1 shows spread `[0, 1]`,
 * whose head is 0 — so seeding the request rather than the head would trade a
 * spurious `flip(1)` for a spurious `flip(0)`.
 */
declare const SEED_OPENING_INDEX: unique symbol;
/**
 * The engine's internal wiring: one sibling reaching another.
 *
 * These were public getters, and they satisfied BOTH halves of the stopping
 * rule above in the worst way. `getPageCollection()` handed back the live
 * model, and `PageCollection.getPages()` returns the actual mutable array — so
 * a consumer could splice or reorder leaves while the spread table, the current
 * indices, the renderer's slots and the flip controller all still described the
 * old model. Not an API-tidiness question: a mutable alias across the façade
 * boundary, producing wrong visible leaves or a later internal failure rather
 * than a supported operation or a loud refusal.
 *
 * The façade answers the questions consumers actually had — `getVisiblePages`,
 * `canTurn`, `getBlockElement`, `getPageElement`, `isReady` — so nothing is
 * lost by closing these.
 */
declare const GET_RENDER: unique symbol;
declare const GET_UI: unique symbol;
declare const GET_COLLECTION: unique symbol;
declare const GET_FLIP: unique symbol;
/**
 * The leaf indices on screen. `PageFlip.getVisiblePages()`'s seam.
 *
 * Symbol-keyed rather than public because the ANSWER belongs on the façade —
 * a consumer should ask the book what it is showing, not reach through it to
 * the collection.
 */
declare const VISIBLE_PAGES: unique symbol;
/**
 * Re-bases the collection on another spread WITHOUT showing it. `Flip`'s seam,
 * used to select the two leaves of a turn and to re-base before a commit.
 *
 * Public, it wrote `currentSpreadIndex` while leaving `currentPageIndex`
 * behind, so the book displayed one spread and believed it was on another —
 * measured on a 6-page landscape book, `setCurrentSpreadIndex(2)` from spread 0
 * left `getCurrentPageIndex()` at 0 and then made `turnToNextPage()` a SILENT
 * refusal, because the bounds check reads the forged index. An un-turnable book
 * with no error. `Flip` itself documents that same two-getters-contradicting
 * failure as one it already had to fix once.
 */
declare const SET_SPREAD_INDEX: unique symbol;
/**
 * Restyles the wrapper for an orientation `Render` has already adopted.
 *
 * The other half of {@link ADOPT_ORIENTATION}, and it was left named one method
 * along — which is why the first attempt at this module claimed to have closed
 * "the last two" seams and had not. Public, it restyled the book for an
 * orientation the renderer has not adopted: measured, a landscape book given
 * `setOrientationStyle('portrait')` reports `getOrientation() === 'landscape'`
 * while its wrapper carries `--portrait` and has been re-laid at the portrait
 * ratio, with no `changeOrientation` emitted.
 */
declare const SET_ORIENTATION_STYLE: unique symbol;
/**
 * Drops the pointer half of an in-flight gesture: the swipe anchor and the
 * captured pointer, and nothing else.
 *
 * `PageFlip.resetUserGesture()` clears the engine's three fields, but the
 * anchor lives on `UI` and survived every settle. The swipe branch in
 * `onPointerUp` gates on that anchor alone, so a release inside `swipeTimeout`
 * committed a turn the reader had already been abandoned out of — and did it
 * against geometry that had just been mirrored, so it landed on the wrong page
 * as well.
 *
 * Narrower than `cancelGesture()` on purpose. That path also runs `userStop`,
 * `abandon()` and `show()`; every caller of this one has already done the
 * engine half itself, and re-running it would dispatch `changeState` twice for
 * one settle.
 */
declare const DROP_POINTER_GESTURE: unique symbol;

/**
 * Type representing a point on a plane
 */
interface Point {
    x: number;
    y: number;
}
/**
 * Type representing a coordinates of the rectangle on the plane
 */
interface RectPoints {
    /** Coordinates of the top left corner */
    topLeft: Point;
    /** Coordinates of the top right corner */
    topRight: Point;
    /** Coordinates of the bottom left corner */
    bottomLeft: Point;
    /** Coordinates of the bottom right corner */
    bottomRight: Point;
}
/**
 * Type representing a rectangle
 */
interface Rect {
    left: number;
    top: number;
    width: number;
    height: number;
}
/**
 * Type representing a book area
 */
interface PageRect {
    left: number;
    top: number;
    width: number;
    height: number;
    /** Page width. If portrait mode is equal to the width of the book. In landscape mode - half of the total width. */
    pageWidth: number;
}

/** Flipping direction (const object — no TS enum reverse map in the bundle). */
declare const FlipDirection: {
    readonly FORWARD: 0;
    readonly BACK: 1;
};
type FlipDirection = (typeof FlipDirection)[keyof typeof FlipDirection];
/** Active corner when flipping. */
declare const FlipCorner: {
    readonly TOP: "top";
    readonly BOTTOM: "bottom";
};
type FlipCorner = (typeof FlipCorner)[keyof typeof FlipCorner];
/** State of the book. */
declare const FlippingState: {
    readonly USER_FOLD: "user_fold";
    readonly FOLD_CORNER: "fold_corner";
    readonly FLIPPING: "flipping";
    readonly READ: "read";
};
type FlippingState = (typeof FlippingState)[keyof typeof FlippingState];

/**
 * Class representing mathematical methods for calculating page position (rotation angle, clip area ...)
 */
declare class FlipCalculation {
    private direction;
    private corner;
    /** Calculated rotation angle to flipping page */
    private angle;
    /** Calculated position to flipping page */
    private position;
    private rect;
    /** The point of intersection of the page with the borders of the book */
    private topIntersectPoint;
    private sideIntersectPoint;
    private bottomIntersectPoint;
    private readonly pageWidth;
    private readonly pageHeight;
    /**
     * The page's own geometry, which cannot change while a turn is in flight:
     * `pageWidth`/`pageHeight` are `readonly`, and a resize builds a new
     * `FlipCalculation`. These were rebuilt inside `calc()` — so on every pointer
     * move and every animation frame — and the three borders were additionally
     * written out twice each, once in the TOP branch and once in the BOTTOM one.
     *
     * Naming them here is the point; the saved work is a side effect. Nothing
     * downstream may mutate them: `intersectSegments` only reads its arguments
     * and returns a fresh point, so no border object ever escapes this class.
     */
    private readonly diagonal;
    private readonly boundRect;
    private readonly topBorder;
    private readonly sideBorder;
    private readonly bottomBorder;
    /**
     * @constructor
     *
     * @param {FlipDirection} direction - Flipping direction
     * @param {FlipCorner} corner - Flipping corner
     * @param pageWidth - Current page width
     * @param pageHeight - Current page height
     */
    constructor(direction: FlipDirection, corner: FlipCorner, pageWidth: number, pageHeight: number);
    /**
     * The main calculation method
     *
     * @param {Point} localPos - Touch Point Coordinates (relative active page!)
     *
     * @returns {boolean} True - if the calculations were successful, false if errors occurred
     */
    calc(localPos: Point): boolean;
    /**
     * Get the crop area for the flipping page
     *
     * @returns {Point[]} Polygon page
     */
    getFlippingClipArea(): (Point | null)[];
    /**
     * Get the crop area for the page that is below the page to be flipped
     *
     * @returns {Point[]} Polygon page
     */
    getBottomClipArea(): (Point | null)[];
    /**
     * Get page rotation angle
     */
    getAngle(): number;
    /**
     * Get page area while flipping
     */
    getRect(): RectPoints;
    /**
     * Get the position of the active angle when turning
     */
    getPosition(): Point;
    /**
     * Get the active corner of the page (which pull)
     */
    getActiveCorner(): Point;
    /**
     * Get flipping direction
     */
    getDirection(): FlipDirection;
    /**
     * Get flipping progress (0-100)
     */
    getFlippingProgress(): number;
    /**
     * Get flipping corner position (top, bottom)
     */
    getCorner(): FlipCorner;
    /**
     * Get start position for the page that is below the page to be flipped
     */
    getBottomPagePosition(): Point;
    /**
     * Get the starting position of the shadow
     */
    getShadowStartPoint(): Point | null;
    /**
     * Get the rotate angle of the shadow
     */
    getShadowAngle(): number;
    private calcAngleAndPosition;
    private updateAngleAndGeometry;
    private calculateAngle;
    private getPageRect;
    private getRectFromBasePoint;
    /**
     * One rotation by `this.angle`. `cos`/`sin` were each evaluated twice per
     * point — eight of each per page rect, where two suffice — for a value that
     * cannot change between the two lines that read it. Same arithmetic, same
     * operand order, same bits out.
     */
    private getRotatedPoint;
    private calculateIntersectPoint;
    private checkPositionAtCenterLine;
    private getSegmentToShadowLine;
}

/**
 * Class representing the flipping process
 */
declare class Flip {
    private readonly render;
    private readonly app;
    private flippingPage;
    private bottomPage;
    private calc;
    /**
     * Bumped every time a turn or fold begins.
     *
     * A completion callback captures it and refuses to tear down state that
     * belongs to a LATER turn — see `animateFlippingTo`.
     */
    private turnGeneration;
    /**
     * Why the last turn was refused, for {@link PageFlip.requestTurn} to report.
     *
     * `boundary` — there is no spread that way — was the only refusal a relative
     * turn could have, so `requestTurn` hard-coded it. `superseded` is a second
     * one, and reporting it as `boundary` would tell a consumer the book is at
     * its end when it is not. Read-and-clear, so a stale reason cannot attach to
     * a later refusal.
     */
    private refusal;
    private state;
    /**
     * The **semantic** direction of the turn in flight: which way the page index
     * moves, i.e. which of `turnToNextPage` / `turnToPrevPage` commits it.
     *
     * It cannot be read back off `calc`, because `FlipCalculation` is handed the
     * *geometric* side instead (`foldSide`) so the fold follows the finger under
     * `direction: 'rtl'`. Under `ltr` the two are always equal; under `rtl` they
     * are always opposites, and taking the commit from the geometric one would
     * turn RTL drags the wrong way round.
     */
    private turnDirection;
    /**
     * Where an in-flight `flipToPage` intends to land, expressed as the spread
     * index the one-step commit has to *step off from* (target ∓ 1).
     *
     * It lives here rather than in the collection because the collection's index
     * is public: parking the phantom there for the whole animation is what let a
     * second `flipToPage` read a spread the book was not on. `null` for every
     * relative turn — `flipNext`, a drag, a click — which lands one spread over
     * from wherever the book actually is.
     */
    private pendingTarget;
    /**
     * Pages whose *drawing* density this turn overrode, so it can be put back.
     * See `applyLandscapeDensity`.
     */
    private densityOverrides;
    /**
     * Instant turns (`flippingTime: 0` / reduced motion) run their final `do()`
     * synchronously inside `startAnimation`. Suppress `turnProgress` for that
     * path — an instant turn has no frames for a scrubber to track.
     */
    private suppressProgress;
    constructor(render: Render, app: PageFlip);
    /**
     * Called when the page folding (User drags page corner)
     *
     * @param globalPos - Touch Point Coordinates (relative window)
     */
    fold(globalPos: Point): void;
    /**
     * Page turning with animation
     *
     * @param globalPos - Touch Point Coordinates (relative window)
     */
    flip(globalPos: Point, direction?: FlipDirection): boolean;
    /**
     * The one turn-starting path. `target` is the absolute spread destination for
     * `flipToPage` and `null` for every relative turn.
     *
     * The order here is load-bearing: an already-running animation is finished
     * *before* `pendingTarget` is overwritten, so the outgoing turn commits its
     * own destination rather than the incoming one.
     */
    private runFlip;
    /**
     * Commit the turn already in flight, and report whether THIS call still owns
     * the book afterwards.
     *
     * `finishAnimation()` is not a quiet cleanup. It runs the outgoing turn's
     * completion callback, which commits the page and emits `flip`
     * **synchronously** — and a listener is entitled to start the next turn from
     * that event (auto-advance, a controlled `page` prop, `flipNext()` inside
     * `onFlip`). By the time control comes back here, that nested turn is fully
     * installed: its own `calc`, its own flipping page, its own running
     * animation, its own `turnGeneration`.
     *
     * The generation guard inside `animateFlippingTo`'s callback cannot see this.
     * It fires when the callback finds the world moved on underneath it, and here
     * the callback has already returned; what moves on is the CALLER. Measured on
     * the built engine, an outer `flipNext()` racing a turn whose `onFlip`
     * flipped again landed on page 3 with events [1, 2, 3] — two commits — where
     * the nested turn alone should have left the book on page 2:
     *
     *   - the outer call overwrites `pendingTarget` and, through `start()` →
     *     `reset()`, the nested turn's `calc`;
     *   - its `startAnimation` then finishes the nested turn's still-running
     *     animation against the outer call's freshly installed state, so the
     *     nested turn commits the OUTER destination;
     *   - the outer turn then commits on top of it.
     *
     * The nested turn is the reader's most recent intent, so it wins and this
     * call is refused. The alternative — letting the outer call clobber it — is
     * what produced the double commit, and there is no ordering in which both
     * can be honoured, because the outer call's own point and direction were
     * computed against a spread the book has since left.
     */
    private finishOutgoingTurn;
    /**
     * @internal Read-and-clear the reason the last turn was refused. Only
     * meaningful immediately after a `false` from `flip` / `flipNext` /
     * `flipPrev`; see {@link Flip.refusal}.
     */
    takeRefusal(): 'boundary' | 'superseded';
    /**
     * Start the flipping process. Find direction and corner of flipping. Creating an object for calculation.
     *
     * @param {Point} globalPos - Touch Point Coordinates (relative window)
     * @param {FlipDirection} forcedDirection - Direction for programmatic turns.
     *   User-originated points must omit it so `rtl` hit-testing applies.
     *
     * @returns {boolean} True if flipping is possible, false otherwise
     */
    start(globalPos: Point, forcedDirection?: FlipDirection): boolean;
    /**
     * Insert the portrait fold copy once, after `changeState` has been announced.
     *
     * Landscape already resolved the live leaf in `start()` (no clone). A second
     * call is a no-op: `newTemporaryCopy` returns the copy it already built, and
     * a drag that becomes a programmed turn must not clone again.
     */
    private installFlippingPages;
    /**
     * A soft page next to a hard one has to be drawn hard for the duration of the
     * turn, or the two halves of the spread disagree about how they bend.
     *
     * The override is recorded and put back by `reset()`. Upstream set it and
     * walked away: `draw()` reads the *drawing* density, so one landscape turn
     * left the neighbour permanently hard — drawn by `drawHard`, unable to curl
     * again for the life of the book, and invisible because nothing ever
     * inspected the value it had changed.
     */
    private applyLandscapeDensity;
    /**
     * Perform calculations for the current page position. Pass data to render object
     *
     * @param {Point} pagePos - Touch Point Coordinates (relative active page)
     */
    private do;
    /**
     * Turn to the specified page number (with animation)
     *
     * Throws `PageFlipError` when the request cannot be satisfied. Returns
     * quietly, having animated nothing, when it ALREADY is — i.e. when `page`
     * shares the current spread, which in landscape includes its partner half.
     * That is a success, not a rejection; see the comment on the guard below.
     *
     * @param {number} page - New page number
     * @param {FlipCorner} corner - Active page corner when turning
     */
    /**
     * MIN-10. Returns `false` when a newer turn overtook this one.
     *
     * Both `return` sites below are deliberate non-errors — nothing about the
     * request was invalid and the book IS moving, just not where this call asked.
     * But `void` meant the caller could not tell, so the React binding's
     * controlled `page` effect saw no change, did not re-run, and left the book
     * resting somewhere the prop had not asked for with nothing reported. A hole
     * in "`page` without `onPageChange` is a genuinely locked book".
     */
    flipToPage(page: number, corner: FlipCorner): boolean;
    /**
     * The synthetic point a programmatic turn starts from, in **global**
     * coordinates.
     *
     * `start()` runs it through `convertToBook`, which subtracts `rect.top`, and
     * re-derives the corner from the reduced y. Passing a book-local y therefore
     * turned every BOTTOM request into a TOP one on any vertically centred book
     * — i.e. the normal `size: 'fixed'` layout, where `rect.top` is half the
     * leftover height. The BOTTOM corner was simply unreachable programmatically.
     *
     * `x` is deliberately the book's own left edge and nothing reads it: the
     * direction is forced, so `getDirectionByPoint` never runs (which is also
     * what keeps `direction: 'rtl'` from inverting a programmatic page index),
     * and the corner comes from `y` alone.
     */
    private cornerPoint;
    /**
     * Turn to the next page (with animation)
     *
     * @param {FlipCorner} corner - Active page corner when turning
     */
    flipNext(corner: FlipCorner): boolean;
    /**
     * Turn to the prev page (with animation)
     *
     * @param {FlipCorner} corner - Active page corner when turning
     */
    flipPrev(corner: FlipCorner): boolean;
    /**
     * Called when the user has stopped flipping
     */
    stopMove(): void;
    /**
     * Fold the corners of the book when the mouse pointer is over them.
     * Called when the mouse pointer is over the book without clicking
     *
     * @param globalPos
     */
    showCorner(globalPos: Point): void;
    /**
     * Starting the flipping animation process
     *
     * @param {Point} start - animation start point
     * @param {Point} dest - animation end point
     * @param {boolean} isTurned - will the page turn over, or just bring it back
     * @param {boolean} needReset - reset the flipping process at the end of the animation
     * @param {'full' | 'partial'} extent - `'full'` is a whole programmatic turn
     *   and runs for exactly the configured `flippingTime`; `'partial'` (a drag
     *   release, a hover peel) settles in proportion to the distance left.
     */
    private animateFlippingTo;
    /**
     * Get the current calculations object. `null` while the book is at rest.
     */
    getCalculation(): FlipCalculation | null;
    /**
     * Get current flipping state
     */
    getState(): FlippingState;
    private setState;
    /**
     * Direction for a *user-originated* point. `direction: 'rtl'` mirrors the
     * hit-test so the left edge turns forward, matching the swipe mapping in
     * `UI` and the keyboard mapping in the React binding. Programmatic turns
     * pass an explicit direction and never reach this.
     */
    private getDirectionByPoint;
    /**
     * How long an animation travelling `travel` px (max-axis, matching
     * `pointsBetween`'s step count) should run.
     *
     * Puddlebend Issue 4: `flippingTime` must mean what it says on every page
     * size. Upstream normalized to a magic 1000 px — duration was
     * `(points / 1000) × flippingTime` below that — so `flippingTime: 800` ran
     * 800 ms on a ≥500 px desktop page and ~560 ms on a 350 px phone leaf: the
     * one setting silently meant different things per device, and a consumer
     * had to reverse-engineer the constant to compensate.
     *
     * The reference is now the book's OWN full turn (`2 × pageWidth`, the
     * corner-to-corner x travel): a full turn takes exactly `flippingTime`
     * everywhere, and a drag released mid-fold settles in proportion to the
     * distance it has left — near the edge it still snaps rather than crawling.
     *
     * Derived from geometric TRAVEL, not `points.length`: `pointsBetween` caps
     * its output at 4097 points, so a count-based formula silently shortened
     * (or would now shorten) turns on very large books.
     */
    private getAnimationDuration;
    /**
     * A turn is possible only when there is another *spread* to move to.
     * Page-index arithmetic is wrong in landscape, where the last spread can
     * hold two pages: it let a forward turn start on the final spread and then
     * read past the end of the spread list.
     */
    private checkDirection;
    /**
     * Drop any in-flight fold. Callers inside a turn use this between frames, so
     * it deliberately does NOT touch `state` — see `abandon()` for the case where
     * the pages themselves are going away.
     */
    private reset;
    /**
     * Abandon an in-flight fold or turn and return to READ.
     *
     * Used when the page collection is replaced underneath an active gesture:
     * the calculation refers to pages that are about to be destroyed, so the turn
     * is dropped rather than committed.
     *
     * @internal Wiring seam for `PageFlip.replacePages` / `destroy`.
     */
    abandon(): void;
    private getBoundsRect;
    private checkState;
    /**
     * @internal Wiring seam for `PageFlip.userStop`, which owns the
     * `disableFlipByClick` policy so a refused click can be reported.
     */
    isPointOnCorners(globalPos: Point): boolean;
    /**
     * Book-x of the left edge of the span the reader can actually SEE.
     *
     * Zero in landscape, where the bounds rect *is* the two visible leaves. In
     * portrait the bounds rect is twice the single leaf and its left half is
     * phantom (`computeBounds` puts `left` at `middle.x - 1.5 * pageWidth`), so
     * the visible leaf starts one `pageWidth` in. See FL1 in
     * {@link Flip.isPointOnCorners}.
     */
    private getVisibleLeft;
    /**
     * Distance from {@link Flip.getVisibleLeft} to the boundary between the BACK
     * region and the FORWARD region — the single definition of the direction
     * split, before any `rtl` mirror (which flips the *meaning* of the two sides,
     * never the geometry of the line between them).
     *
     * Landscape splits the visible span in half, because the left leaf IS the
     * previous page. Portrait gives BACK the leading 2/5 of the single leaf — see
     * FL2 in {@link Flip.getDirectionByPoint} for why the two differ.
     *
     * Shared with {@link Flip.isPointOnCorners} so a corner band can never be
     * measured against a boundary the direction does not use (I10).
     */
    private getDirectionSplitOffset;
}

declare const PageOrientation: {
    readonly LEFT: 0;
    readonly RIGHT: 1;
};
type PageOrientation = (typeof PageOrientation)[keyof typeof PageOrientation];
declare const PageDensity: {
    readonly SOFT: "soft";
    readonly HARD: "hard";
};
type PageDensity = (typeof PageDensity)[keyof typeof PageDensity];
/**
 * Class representing a book page as an HTML Element.
 *
 * COLLAPSED from an abstract `Page` plus a single `HTMLPage` subclass. The
 * subclass held the entire draw path; the base held density/orientation state.
 * That is not a renderer seam — it is one leaf class split at an arbitrary
 * line. See `docs/ABSTRACTION-BOUNDARY.md`.
 */
declare class Page {
    /** State of the page on the basis of which rendering */
    private state;
    /** Render object */
    private render;
    /** Page Orientation */
    private orientation;
    /** Density at creation */
    private createdDensity;
    /** Density at the time of rendering (Depends on neighboring pages) */
    private nowDrawingDensity;
    private readonly element;
    private copiedElement;
    private temporaryCopy;
    /**
     * Last css string + background this leaf wrote via `applyEngineStyle`
     * (PLAN-3.1 B3.1). `null` means "no cache" — next draw always stamps.
     * Invalidated on orientation/density changes, adopt/release, and collection
     * `invalidateDrawCache()` (resize / settings / reload).
     */
    private lastEngineCss;
    private lastBackground;
    /**
     * True only for the throwaway leaf built by `newTemporaryCopy()`.
     *
     * `draw()` re-emits the engine's declarations every frame, so anything the
     * clone needs in its inline style has to be re-emitted too rather than set once
     * at clone time. Private, and set by `newTemporaryCopy` on the *other*
     * instance — legal because TypeScript's `private` is per-class, not
     * per-instance.
     */
    private isTemporaryCopy;
    /**
     * Back-reference from a temporary copy to the leaf that owns it (PLAN-3.1
     * B3.2). `null` on every real leaf. The renderer only ever holds the clone
     * (`setFlippingPage`), and `hideTemporaryCopy()` must run on the OWNER —
     * ownership used to exist only owner→clone, so a delta clear that saw the
     * clone leave the working set had no constant-time path to the owner.
     * Set by `newTemporaryCopy` on the clone (same per-class private access as
     * `isTemporaryCopy`).
     */
    private copyOwner;
    constructor(render: Render, element: HTMLElement, density: PageDensity);
    newTemporaryCopy(): Page;
    getTemporaryCopy(): Page | null;
    /**
     * Owner leaf of a temporary copy, or `null` when this is not a copy.
     * @internal Render delta-clear (B3.2) — not part of the published surface.
     */
    getCopyOwner(): Page | null;
    hideTemporaryCopy(): void;
    draw(tempDensity?: PageDensity): void;
    private drawHard;
    private drawSoft;
    simpleDraw(orient: PageOrientation): void;
    /**
     * Apply the engine's declarations without disturbing the consumer's.
     *
     * Parses rather than taking an object because the draw paths compose their
     * declarations as strings and several are conditional; converting all three to
     * property maps would be a much larger change to the hot path for the same
     * result. The parse is ~15 declarations on at most four leaves per frame.
     *
     * B3.1: skip the DOM write when css + background match the last stamp on
     * this leaf. Invalidation is the other half of correctness — see
     * {@link invalidateDrawCache}.
     */
    private applyEngineStyle;
    /**
     * Drop the memoized engine-style stamp so the next draw rewrites the DOM.
     *
     * Called from density/orientation setters, UI adopt/release, and collection
     * `invalidateDrawCache()` (Render.update / reload). Also walks the temporary
     * copy — it is not in the collection.
     *
     * @internal
     */
    invalidateDrawCache(): void;
    getElement(): HTMLElement;
    /**
     * H7. Nothing to do: an HTML leaf is its element, and the element exists
     * before the page does. `ImagePage.load()` decodes a bitmap and its `isLoad`
     * genuinely gates drawing; this class carried a field of the same name that
     * was written here and read nowhere, which reads like a gate and is not one.
     * The method stays because collections still call `load()`; the field is gone.
     */
    load(): void;
    /**
     * Set page orientation
     *
     * @param {PageOrientation} orientation
     */
    setOrientation(orientation: PageOrientation): void;
    /**
     * Set temp page density to next render
     *
     * @param {PageDensity}  density
     */
    setDrawingDensity(density: PageDensity): void;
    /**
     * NF1. The class follows the density, and it only did for ONE of the two
     * setters.
     *
     * `setDrawingDensity` above syncs it; `setDensity` — which writes the page's
     * PERMANENT density and is what `PageCollection.createSpread` calls to make a
     * cover hard — did not. So an engine-inferred cover ended up
     * `getDensity() === 'hard'` while its element still read
     * `class="stf__item --soft"`. Consumer CSS written against `.stf__item.--hard`
     * therefore never matched a cover, and `--soft` matched a leaf the engine
     * draws through `drawHard` — the class asserted the opposite of the truth.
     *
     * Safe to overwrite, because this class is engine OUTPUT and not input: the
     * density a consumer DECLARES is `data-density="hard"`, which
     * `PageCollection.load` reads, and nothing anywhere reads `--hard` back.
     * A consumer who styles against it is reading a value the engine publishes,
     * so publishing the true one is the fix rather than the risk.
     *
     * It is also only safe to do now. Until `updateFromHtml` was reordered to
     * adopt before loading (NF2), `UI.adopt` snapshotted its "pre-existing
     * engine classes" AFTER the engine had already stamped them — so a class
     * written here would have been recorded as the consumer's and left behind on
     * their element forever.
     */
    setDensity(density: PageDensity): void;
    /**
     * Set page position
     *
     * @param {Point} pagePos
     */
    setPosition(pagePos: Point): void;
    /**
     * Set page angle
     *
     * @param {number} angle
     */
    setAngle(angle: number): void;
    /**
     * Set page crop area
     *
     * @param {Point[]} area
     */
    setArea(area: (Point | null)[]): void;
    /**
     * Rotate angle for hard pages to next render
     *
     * @param {number} angle
     */
    setHardDrawingAngle(angle: number): void;
    /**
     * Rotate angle for hard pages
     *
     * @param {number} angle
     */
    setHardAngle(angle: number): void;
    /**
     * Get temp page density
     */
    getDrawingDensity(): PageDensity;
    /**
     * Get a constant page density
     */
    getDensity(): PageDensity;
    /**
     * Get rotate angle for hard pages
     */
    getHardAngle(): number;
    /**
     * Release anything the page owns beyond its own object graph.
     *
     * An HTML leaf borrows a node the host owns; dispose only hides the temporary
     * copy created for a soft turn.
     */
    dispose(): void;
}

/**
 * How the book decides its own size.
 *
 * `'stretch'` was the old name for `'responsive'` and it stated something
 * false: the book does not stretch, it fits the host while preserving the
 * declared aspect ratio. Someone reading `stretch` expects distortion.
 */
type SizeMode = 'fixed' | 'responsive';
declare const SizeMode: {
    FIXED: "fixed";
    RESPONSIVE: "responsive";
};
/**
 * Which way the book reads and binds.
 *
 * Named `readingDirection`, not `direction`, because `FlipDirection`
 * (`FORWARD` / `BACK`) is a different axis and the two autocompleted together.
 * The bare word "direction" now never appears unqualified in the public API.
 */
type ReadingDirection = 'ltr' | 'rtl';
/**
 * What a click on the book does.
 *
 * Replaces `disableFlipByClick`, which was false as written: with it `true`,
 * clicking a CORNER still flipped. Three states, one of which — "drag only" —
 * was previously unreachable.
 */
type FlipOnClick = 'anywhere' | 'corners' | 'never';
/** Pointer hardware the book responds to. */
type PointerKind = 'mouse' | 'touch' | 'pen';
declare const ALL_POINTERS: readonly PointerKind[];
/**
 * What a CALLER writes. Every key optional except the two that are not.
 *
 * Kept separately from the resolved settings for the whole life of the engine,
 * and that is load-bearing rather than tidiness:
 *
 *  - `updateSettings` re-resolves from AUTHORED input, so "was this bound
 *    explicitly supplied?" stays answerable. Merging into the already-resolved
 *    object made every synthesised bound look authored, so a rule about
 *    explicit bounds would have failed an unrelated `updateSettings({ drawShadow })`.
 *  - `getSettings()` can round-trip. Previously `responsive → fixed →
 *    responsive` returned bounds pinned to width/height rather than the ones
 *    the caller declared, because the fixed pass overwrote them in place.
 */
interface FlipOptions {
    /** Required. A book with no declared page size cannot lay out. */
    width: number;
    /** Required. */
    height: number;
    /** Page the book OPENS on. Opening is not turning: it emits no `flip`. */
    initialPage?: number;
    sizing?: SizeMode;
    /** Only meaningful under `sizing: 'responsive'`. */
    minWidth?: number;
    maxWidth?: number;
    minHeight?: number;
    maxHeight?: number;
    drawShadow?: boolean;
    /**
     * Upper bound on a turn's duration in ms — NOT the duration of an ordinary
     * turn, which is scaled by how far the leaf actually travels. A typical move
     * runs at roughly 40% of this. `0` is instant and is not an error.
     */
    flippingTime?: number;
    usePortrait?: boolean;
    startZIndex?: number;
    autoSize?: boolean;
    /** Shadow intensity, 0..1. */
    maxShadowOpacity?: number;
    /**
     * First and last leaves are hard and shown alone. This is the LAYOUT switch
     * for the whole book, not a visibility toggle — the old name `showCover`
     * read as one.
     */
    hardCovers?: boolean;
    /**
     * Let a touch or pen drag scroll the page instead of turning a leaf.
     * Formerly `mobileScrollSupport`, which named a device class it never tested:
     * the check is `pointerType !== 'mouse'`, so it covers pen and every touch
     * surface including a desktop touchscreen.
     */
    allowTouchScroll?: boolean;
    /**
     * Do not start a fold on buttons, links and form controls. Formerly
     * `clickEventForward`, which claimed to forward an event; nothing is
     * forwarded — the engine simply declines to fold.
     */
    respectInteractiveContent?: boolean;
    /**
     * Pointer hardware that can turn a page. Defaults to all three.
     *
     * Formerly the boolean `useMouseEvents`, which gated the ONE pointer path, so
     * `false` silently disabled touch and pen as well — a consumer wanting "no
     * mouse turning, keep swipe on tablets" shipped a book that could not be
     * turned on a phone. A list is the smallest thing that expresses that; `[]`
     * disables pointer turning entirely.
     */
    pointerInput?: readonly PointerKind[];
    swipeDistance?: number;
    /**
     * Peel a corner up when the pointer hovers it. Formerly `showPageCorners`,
     * which showed nothing — the corners are always visible; this enables the
     * hover peel.
     */
    foldCornerOnHover?: boolean;
    flipOnClick?: FlipOnClick;
    /**
     * Opaque fill behind every leaf, so content cannot bleed through a fold.
     *
     * NOT renamed to `foldBackground`: it paints the static leaves too, so that
     * name would describe half the contract.
     */
    pageBackground?: string;
    respectReducedMotion?: boolean;
    readingDirection?: ReadingDirection;
    /**
     * Inject the engine's stylesheet at load (default true). C5: under a strict
     * CSP a runtime `<style>` tag is dead on arrival — set false and ship the
     * exported `style.css` / `FLIPBOOK_CSS` yourself. Consumed while the book
     * is BUILT, so it is construction-time: not in `LiveSetting`, refused by
     * `updateSettings`, and the React binding remounts on a change to it.
     */
    injectStyles?: boolean;
}
/**
 * Settings that are consumed while the book is BUILT and never read again, so
 * `updateSettings` cannot make them take effect. Rejected at compile time
 * rather than warned about at runtime.
 */
type LiveSetting = Omit<FlipOptions, 'hardCovers' | 'initialPage' | 'injectStyles'>;
/** The resolved, fully-populated settings the engine reads. Every key present. */
interface FlipSetting {
    initialPage: number;
    sizing: SizeMode;
    width: number;
    height: number;
    minWidth: number;
    maxWidth: number;
    minHeight: number;
    maxHeight: number;
    drawShadow: boolean;
    flippingTime: number;
    usePortrait: boolean;
    startZIndex: number;
    autoSize: boolean;
    maxShadowOpacity: number;
    hardCovers: boolean;
    allowTouchScroll: boolean;
    respectInteractiveContent: boolean;
    pointerInput: readonly PointerKind[];
    swipeDistance: number;
    foldCornerOnHover: boolean;
    flipOnClick: FlipOnClick;
    pageBackground: string;
    respectReducedMotion: boolean;
    readingDirection: ReadingDirection;
    injectStyles: boolean;
}

type FrameAction = () => void;
type AnimationSuccessAction = () => void;
/**
 * Book orientation
 */
declare const Orientation: {
    readonly PORTRAIT: "portrait";
    readonly LANDSCAPE: "landscape";
};
type Orientation = (typeof Orientation)[keyof typeof Orientation];
/**
 * Class responsible for rendering the book.
 *
 * COLLAPSED from an abstract `Render` plus a single `HTMLRender` subclass. The
 * subclass held drawFrame/shadow DOM paint; the base already held the rAF loop,
 * layout, and orientation — and was itself DOM-bound (`offsetWidth`, Safari
 * sniff). That is not a renderer seam — it is one class split at an arbitrary
 * line. See `docs/ABSTRACTION-BOUNDARY.md`.
 */
declare class Render {
    private readonly setting;
    private readonly app;
    /** Parent HTML Element (the engine's `.stf__block`) */
    private readonly element;
    private outerShadow;
    private innerShadow;
    private hardShadow;
    private hardInnerShadow;
    /** Left static book page */
    private leftPage;
    /** Right static book page */
    private rightPage;
    /** Page currently flipping */
    private flippingPage;
    /** Next page at the time of flipping */
    private bottomPage;
    /**
     * Pages that carried `--shown` (and copy-owners of temporary movers) after
     * the previous `drawFrame`. PLAN-3.1 B3.2: `clear()` is a delta against this
     * set rather than a walk of the live collection. Held as `Page` references
     * so a sweep still works after `PageFlip.clear()` destroys the collection
     * (that path empties the collection BEFORE `releasePages` → `cancelAnimation`).
     */
    private lastShown;
    /**
     * The **geometric side** the current fold lives on, not the semantic turn
     * direction. Restamped by `setDirection` before every turn, which applies the
     * `direction: 'rtl'` mirror exactly once — see {@link foldSide}.
     *
     * Everything downstream of this field is geometry: local↔global conversion,
     * `PageOrientation` for the mover and the page under it, shadow gradient
     * sense, and the hard-page z-order in `drawFrame`. None of them care which
     * page index the book is heading for; all of them care which half of the book
     * the leaf is being pulled off.
     */
    private direction;
    /** Current book orientation */
    private orientation;
    /** Сurrent state of the shadows */
    private shadow;
    /** Сurrent animation process */
    private animation;
    /** Page borders while flipping */
    private pageRect;
    /** Current book area */
    private boundsRect;
    /**
     * True while `ADOPT_ORIENTATION` is restyling the wrapper. That restyle
     * changes the dist box and re-enters `update()`; those inner bounds changes
     * must not abandon a turn started from the outer cancel's `changeState`.
     */
    private adoptingOrientation;
    /**
     * Timestamp of the frame currently being rendered, or `null` when no frame
     * has run yet in this loop generation. Cleared by `start()`/`stop()` — see
     * `AnimationProcess.startedAt` (R5).
     */
    private timer;
    /** Active requestAnimationFrame id; 0 when no frame is pending. */
    private rafId;
    /**
     * True between `start()` and `stop()`.
     *
     * R8: `rafId !== 0` used to be the same question as "is this book alive?"
     * because the loop re-armed unconditionally. Now that it parks when there is
     * nothing to draw, the two questions are different — a parked loop has no
     * pending frame and is still perfectly alive — and only this field answers
     * the second one. It is what stops {@link requestFrame} resurrecting a loop
     * that was deliberately stopped (`destroy`, `attachMode` replacing a mode).
     */
    private running;
    /**
     * Something changed that the last drawn frame does not reflect.
     *
     * Cleared at the TOP of {@link render}, so anything a frame action, an
     * `onAnimateEnd` or a `drawFrame` mutates re-arms the loop for one more
     * frame. Every mutator on this class sets it through {@link requestFrame};
     * there is no other way for renderer state to change, which is what makes
     * "nothing to draw" a decidable question rather than a guess.
     */
    private dirty;
    /**
     * The scheduler closure of the current loop generation, or `null` when the
     * loop has never started or has been stopped.
     *
     * Kept so a parked loop can be resumed **without** going through `start()`:
     * `start()` calls `update()` (two forced layout reads) and bumps the
     * generation, and doing that on every pointer move — a parked loop is woken
     * by each one — would trade a rAF for a layout thrash.
     */
    private frameLoop;
    /**
     * A frame has been requested and its callback has not run yet.
     *
     * The pending-ness of a frame, kept separately from {@link rafId} — see
     * {@link scheduleFrame} for why the id cannot answer that question.
     */
    private framePending;
    /**
     * Bumped by every `start()` and `stop()`. A scheduled `loop` callback only
     * runs if its captured generation is still current, so a frame queued by a
     * loop that has since been stopped (or superseded by a restart) is dropped.
     *
     * R7: this replaces comparing a captured rAF *id* against `this.rafId`. That
     * id was read by the closure before `let id = requestAnimationFrame(loop)`
     * had initialised it — a temporal dead zone the real rAF never enters
     * (it is never synchronous), but a synchronous fake, a polyfill, or a test
     * double does, and it threw `ReferenceError: Cannot access 'id' before
     * initialization`. A counter owned by the instance is initialised before the
     * closure exists, so the identity check has no ordering hazard at all.
     */
    private loopGeneration;
    /**
     * Bumped by every `startAnimation` and every `cancelAnimation`.
     *
     * U5. `startAnimation` opens with `finishAnimation()`, and that callback is
     * `onAnimateEnd` — the thing that turns the page. A consumer chaining a turn
     * from `onFlip` (auto-advance, a controlled `page` prop, a queued gesture)
     * therefore re-enters `startAnimation` *from inside* the outer one, installs
     * its animation, and returns; the outer call then ran `this.animation = {...}`
     * unconditionally and replaced it. The chained animation's `onAnimateEnd`
     * never ran: a page turn that never commits.
     *
     * This is the OVERWRITE, not R4's NULL, and R4's fix does not reach it — R4
     * stopped a trailing `= null` from discarding a nested install, while here the
     * discard is the ordinary assignment at the bottom of the method.
     *
     * The nested animation wins, and the outer request is dropped rather than
     * merged, because by then the nested one owns the engine: `Flip.start` has
     * already replaced `calc`, the flipping page and `turnGeneration`. Letting the
     * outer animation install would drive the *new* calculation with the *old*
     * turn's frames, and its `onAnimateEnd` would commit a second page turn on top
     * of the one the callback just committed.
     *
     * A counter rather than "is `this.animation` still null?" because a nested
     * INSTANT turn (`flippingTime: 0`, reduced motion) installs nothing at all —
     * it runs its final frame and its callback synchronously — and that is exactly
     * where consumers auto-advance.
     */
    private animationGeneration;
    /**
     * Safari browser definitions for resolving a bug with a css property clip-area
     *
     * https://bugs.webkit.org/show_bug.cgi?id=126207
     */
    private safari;
    /**
     * @param app - PageFlip object
     * @param setting - Configuration object
     * @param element - Parent HTML Element (the engine's `.stf__block`)
     */
    constructor(app: PageFlip, setting: FlipSetting, element: HTMLElement);
    private createShadows;
    /**
     * Reload the render area, after update pages
     */
    reload(): void;
    /**
     * Bust every leaf's applyEngineStyle memo when a collection is attached.
     * No-op for render-loop harnesses that stub `app` without GET_COLLECTION.
     */
    private bustPageDrawCaches;
    /**
     * Executed when requestAnimationFrame is called. Performs the current animation process and call drawFrame()
     *
     * @param timer
     */
    private render;
    /**
     * Running requestAnimationFrame, and rendering process
     */
    start(): void;
    /**
     * Arm one animation frame, unless one is already armed or the loop is
     * stopped.
     *
     * R8: "is a frame already armed?" is {@link framePending}, NOT `rafId !== 0`.
     * Under a SYNCHRONOUS `requestAnimationFrame` — a polyfill, a test double,
     * `jest`'s timer shim — the callback runs before `requestAnimationFrame`
     * returns, so the assignment of its id lands *after* the frame it identifies
     * has already finished and parked. `rafId` is then a non-zero id for a frame
     * that will never fire, and a loop keyed on it would refuse to schedule
     * anything ever again: the book stops drawing and never restarts, which is a
     * far worse defect than the idling this whole change removes. The flag is set
     * BEFORE the call and cleared by the callback, so the ordering cannot lie.
     */
    private scheduleFrame;
    /**
     * Is there nothing left to draw?
     *
     * Three ways to answer "no", and all three are load-bearing:
     *
     *  - **an animation is in flight** — every frame moves the leaf;
     *  - **{@link dirty}** — some renderer state changed since the last frame.
     *    Every mutator here routes through {@link requestFrame}, so this covers a
     *    turn, a drag, a corner hover, a resize, an orientation change, a
     *    collection swap and `update()` without any of them knowing about the
     *    scheduler;
     *  - **{@link needsContinuousFrames}** — the renderer paints something that
     *    moves on its own clock, with no state change to observe.
     */
    private isIdle;
    /**
     * Does this renderer paint something that changes without anyone telling it?
     *
     * HTML mode has nothing of the kind — an idle book parks. Canvas mode used
     * to force continuous frames for its loader spinner; that path is gone
     * (ADR 0002).
     */
    private needsContinuousFrames;
    /**
     * Suspend the loop with nothing to draw. NOT `stop()`: the loop is still
     * *running* in the sense that matters — {@link requestFrame} may resume it —
     * and the generation deliberately does not move, so the closure `start()`
     * built stays valid and is reused on the next wake.
     */
    private park;
    /**
     * Ask for one more frame, resuming the loop if it has parked.
     *
     * Called by every mutator on this class, so a caller changing renderer state
     * never has to know the loop can park. Cheap and idempotent: with a frame
     * already pending it only sets a flag.
     *
     * `protected`, not public: adding to the published surface is a product
     * decision, and nothing outside the renderer needs it — every engine-side
     * mutation already goes through a method here, and a consumer that wants a
     * repaint has `PageFlip.update()`. A subclass (canvas, on image decode) is
     * the one caller that could plausibly need it, and it has it.
     */
    protected requestFrame(): void;
    /** Cancel the render loop. Safe to call more than once. */
    stop(): void;
    /**
     * Start a new animation process
     *
     * @param {FrameAction[]} frames - Frame list
     * @param {number} duration - total animation duration
     * @param {AnimationSuccessAction} onAnimateEnd - Animation callback function
     */
    startAnimation(frames: FrameAction[], duration: number, onAnimateEnd: AnimationSuccessAction): void;
    /**
     * End the current animation process and call the callback
     */
    finishAnimation(): void;
    /**
     * Recalculate the size of the displayed area, and update the page orientation
     */
    update(): void;
    /**
     * Calculate the size and position of the book depending on the parent element and configuration parameters
     *
     * `observed` is false when the container has no measurable box; the rect is
     * still computed (it collapses to the container's zeros) so that geometry
     * callers keep working on a book nobody can see, but callers must not treat
     * it — or the orientation that falls out of it — as a measurement. See
     * {@link update}.
     */
    private computeBounds;
    /**
     * Set the current parameters of the drop shadow
     *
     * @param {Point} pos - Shadow Position Start Point
     * @param {number} angle - The angle of the shadows relative to the book
     * @param {number} progress - Flipping progress in percent (0 - 100)
     * @param {FlipDirection} direction - Flipping Direction, the direction of the shadow gradients
     */
    setShadowData(pos: Point, angle: number, progress: number, direction: FlipDirection): void;
    /**
     * Clear shadow
     */
    clearShadow(): void;
    /**
     * Abandon the running animation WITHOUT committing it.
     *
     * `finishAnimation()` is a commit: it runs the final frame and invokes
     * `onAnimateEnd`, which turns the page. When the collection underneath is
     * being replaced, that callback belongs to pages that no longer exist, so the
     * turn must be dropped rather than finished.
     */
    /**
     * Is an animation currently in flight?
     *
     * `Flip` needs this to tell a machine-driven fold — a corner peel-in, a
     * snap-back, a turn — from one the reader is dragging, because a drag never
     * animates. See V1 in {@link Flip.fold}. Deliberately not `getAnimation()`:
     * the process object is the renderer's, and handing it out invites a caller
     * to reach into `frames` or `startedAt`.
     */
    isAnimating(): boolean;
    cancelAnimation(): void;
    /**
     * Drop every page reference the renderer holds.
     *
     * Emptying the collection is not enough to release pages — and for canvas a
     * page owns a decoded image — because the renderer keeps its own left/right/
     * flipping/bottom references.
     */
    releasePages(): void;
    /**
     * Get parent block offset width
     */
    getBlockWidth(): number;
    /**
     * Get parent block offset height
     */
    getBlockHeight(): number;
    /**
     * The geometric side of the current fold — see {@link Render.direction}.
     *
     * Under `direction: 'ltr'` this is identical to the direction the turn was
     * started with. Under `'rtl'` it is its mirror, because the mirrored *turn*
     * is performed by folding the *other* half of the book.
     */
    getDirection(): FlipDirection;
    /**
     * Сurrent size and position of the book
     */
    getRect(): PageRect;
    /**
     * Get configuration object
     */
    getSettings(): FlipSetting;
    /**
     * Get current book orientation
     */
    getOrientation(): Orientation;
    /**
     * Set page area while flipping
     *
     * @param direction
     */
    setPageRect(pageRect: RectPoints | null): void;
    /**
     * Announce the **semantic** direction of the turn that is starting; the
     * renderer stores the geometric side that turn folds on.
     *
     * The mirror lives here, and only here, on purpose. `direction: 'rtl'`
     * mirrors the turn direction (`Flip.getDirectionByPoint`, `UI.swipeDirection`)
     * — but every geometric consumer of {@link Render.direction} then read that
     * already-mirrored value and mirrored the *coordinates* with it, which is the
     * thing CLAUDE.md forbids: `convertToPage` derives local x from the direction,
     * so an RTL drag was measured against the half of the book the finger was not
     * on. A 30 px drag reported 92.5% progress instead of 7.5% and committed a
     * turn on release.
     *
     * Deriving the side inside the setter, rather than at the call site, is what
     * makes that unrepeatable: a future caller cannot forget the mirror, because
     * there is no un-mirrored way to reach the field.
     *
     * @param direction - where the book is heading in page order
     */
    setDirection(direction: FlipDirection): void;
    /**
     * Set right static book page
     *
     * @param page
     */
    setRightPage(page: Page | null): void;
    /**
     * Set left static book page
     * @param page
     */
    setLeftPage(page: Page | null): void;
    /**
     * Set next page at the time of flipping
     * @param page
     */
    setBottomPage(page: Page | null): void;
    /**
     * Set currently flipping page
     *
     * @param page
     */
    setFlippingPage(page: Page | null): void;
    /**
     * Coordinate conversion function. Window coordinates -> to book coordinates
     *
     * @param {Point} pos - Global coordinates relative to the window
     * @returns {Point} Coordinates relative to the book
     */
    convertToBook(pos: Point): Point;
    isSafari(): boolean;
    /**
     * Coordinate conversion function. Window coordinates -> to current coordinates of the working page
     *
     * @param {Point} pos - Global coordinates relative to the window
     * @param {FlipDirection} direction  - Current flipping direction
     *
     * @returns {Point} Coordinates relative to the work page
     */
    convertToPage(pos: Point, direction?: FlipDirection | null): Point;
    /**
     * Coordinate conversion function. Coordinates relative to the work page -> Window coordinates
     *
     * @param {Point} pos - Coordinates relative to the work page
     * @param {FlipDirection} direction  - Current flipping direction
     *
     * @returns {Point} Global coordinates relative to the window
     */
    convertToGlobal(pos: Point | null, direction?: FlipDirection | null): Point | null;
    /**
     * Non-nullable variant of {@link convertToGlobal} for callers that already
     * hold a point.
     */
    convertPointToGlobal(pos: Point, direction?: FlipDirection): Point;
    /**
     * X1. The bounds rect **re-anchored to the leaf this fold is actually
     * pulling** — the frame every local↔global conversion is expressed in.
     *
     * The fold-local frame has its origin on the folded leaf's *spine* and runs
     * `+x` towards that leaf's free edge, so the leaf occupies `[0, pageWidth]`
     * and `FlipCalculation` can be direction-agnostic: `x = pageWidth` is
     * untouched, `x = 0` is folded flat onto the spine, `x = -pageWidth` is
     * turned. A BACK fold reads as a rightward on-screen curl purely because its
     * frame is mirrored — its `+x` points left.
     *
     * Both conversions (`convertToPage` here, `convertPageToGlobal` in
     * `geometry.ts`) put that origin at `left + width / 2`, which is right for
     * three of the four cases and was wrong for the fourth:
     *
     * - **Landscape.** Both leaves meet at the middle of the bounds rect, so the
     *   FORWARD leaf's left edge and the BACK leaf's right edge are the same
     *   line. One axis serves both. Unchanged by this fix.
     * - **Portrait FORWARD.** The single visible leaf sits on the RIGHT half of
     *   the bounds rect (`computeBounds`: `left = middle.x - pageWidth / 2 -
     *   pageWidth`), so `left + width / 2` is that leaf's own left edge — which
     *   is exactly the spine a forward fold pivots on. Also unchanged.
     * - **Portrait BACK.** The spine is the visible leaf's RIGHT edge, one whole
     *   `pageWidth` further along, and nothing moved the axis there. The frame
     *   was mirrored about the leaf's LEFT edge instead, so the entire visible
     *   leaf mapped to *negative* local x: touching its left edge already read
     *   `x = 0`, a 30 px inward drag read `-30` and **57.5 % progress**, and
     *   `Flip.stopMove` commits on `pos.x <= 0` — so every portrait back drag,
     *   however small, turned the page and could never snap back. The same
     *   displacement moved the geometry it drew: the leaf underneath starts at
     *   local `{ x: pageWidth }`, which converted to a global x one `pageWidth`
     *   off the left of the visible page.
     *
     * This is the same split the `rtl` fix (I2) introduced, applied one level
     * down: `direction` here is already the **geometric** fold side (see
     * {@link Render.direction}), and this method answers the only remaining
     * geometric question — *which leaf's spine is that side pivoting on*.
     *
     * Expressed as a shifted `left` rather than as a second formula on purpose:
     * the forward and inverse conversions live in two files and both derive the
     * origin from `left + width / 2`, so re-anchoring the rect keeps them exact
     * inverses of each other by construction. Nothing here touches
     * {@link Render.getRect} — the public {@link PageFlip.getBoundsRect} keeps
     * meaning "the notional two-page area of the book", which is what layout,
     * hit-testing, `simpleDraw` and the hard-page spine all read it as.
     */
    private getFoldRect;
    /**
     * Casting the coordinates of the corners of the rectangle in the coordinates relative to the window
     *
     * @param {RectPoints} rect - Coordinates of the corners of the rectangle relative to the work page
     * @param {FlipDirection} direction  - Current flipping direction
     *
     * @returns {RectPoints} Coordinates of the corners of the rectangle relative to the window
     */
    convertRectToGlobal(rect: RectPoints, direction?: FlipDirection): RectPoints;
    /**
     * Draw inner shadow to the hard page
     */
    private drawHardInnerShadow;
    /**
     * Draw outer shadow to the hard page
     */
    private drawHardOuterShadow;
    /**
     * Draw inner shadow to the soft page
     */
    private drawInnerShadow;
    /**
     * Draw outer shadow to the soft page
     */
    private drawOuterShadow;
    /**
     * Draw left static page
     */
    private drawLeftPage;
    /**
     * Draw right static page
     */
    private drawRightPage;
    /**
     * Draw the next page at the time of flipping.
     * Skip only when the mover is the bottom page (hard-cover), never on
     * portrait BACK as a direction — that skip is the duplicate-current-page bug.
     */
    private drawBottomPage;
    /**
     * Rendering action on each requestAnimationFrame call. The entire rendering
     * process is performed only in this method.
     *
     * Body order is load-bearing: clear → left → right → bottom → flipping
     * zIndex+draw → shadows. `protected` so test harnesses can override it.
     */
    protected drawFrame(): void;
    /**
     * Working set for the current frame: left / right / flipping / bottom, plus
     * the owner of any temporary-copy mover (so the owner stays booked while the
     * clone is drawn and `hideTemporaryCopy` runs when the clone leaves).
     */
    private collectWorkingSet;
    /**
     * Delta clear (PLAN-3.1 B3.2). Only pages that left the working set since the
     * last frame lose `--shown` / have their temporary copy hidden. Never walks
     * the live collection — a steady-state `drawFrame` must not touch `getPages`.
     */
    private clear;
    /**
     * Full cleanup of the retained shown-set before discarding it (`reload`,
     * `cancelAnimation`, collection replacement via `releasePages`). Iterates
     * `lastShown` plus the current page slots — never the live collection.
     * Not per-frame.
     */
    private sweepShownSet;
}

type NumberArray = number[];
/**
 * Сlass representing a collection of pages
 */
/**
 * The book's page and spread model.
 *
 * COLLAPSED from an abstract `PageCollection` plus a single `HTMLPageCollection`
 * subclass whose only variation was which page class it constructed. That is
 * not a renderer seam — it is one class split at the constructor.
 *
 * The MODEL here is genuinely renderer-agnostic and worth keeping cohesive:
 * spreads, indices, spread-bounded navigation, the RTL mirror, the ADR 0003
 * announcement guard. `docs/WEBGL_RENDERER.md` identifies exactly this — the
 * spread model plus a progress signal — as what a second renderer would
 * consume. What it does NOT identify is `load()` as the override point.
 *
 * So the inheritance goes and the model stays. When a second renderer is real,
 * the seam to extract is a headless controller shaped by that consumer, not a
 * subclass hook shaped by guesswork.
 */
declare class PageCollection {
    protected readonly app: PageFlip;
    protected readonly render: Render;
    protected readonly isShowCover: boolean;
    /** Pages List */
    protected pages: Page[];
    /** Index of the current page in list */
    protected currentPageIndex: number;
    /** Number of the current spread in book */
    protected currentSpreadIndex: number;
    /**  Two-page spread in landscape mode */
    protected landscapeSpread: NumberArray[];
    /**  One-page spread in portrait mode */
    protected portraitSpread: NumberArray[];
    private readonly pagesElement;
    constructor(app: PageFlip, render: Render, _element: HTMLElement, items: NodeListOf<HTMLElement> | HTMLElement[]);
    /**
     * Inherit the page index the collection this one REPLACES was reporting.
     *
     * ADR 0003 made `flip` fire only when the index changes, and a replacement
     * collection breaks that predicate unless it is told where the book already
     * was. `updateFromHtml` / `replacePages` preserve the outgoing index, build a
     * fresh collection — which starts at 0 — and re-show the preserved index. The
     * guard then compared 0 against 2 and announced a turn to page 2 for a reader
     * already on page 2 and never moved. Swapping page nodes under a React book
     * is the common case, so that fired on essentially every re-render.
     *
     * Seeding closes it without weakening anything: if the new book is shorter
     * and the index clamps, the comparison is against the real outgoing index and
     * the change IS announced.
     *
     * **Keyed by a module-private symbol (see `internal.ts`).** The first
     * shape of this fix was a public `adoptCurrentPageIndex(n)`, which was worse
     * than the bug: `PageCollection` is exported and handed out by
     * `getPageCollection()`, so a consumer could pre-load the baseline and then
     * SUPPRESS a real `flip` — set 4 while on page 2, call `update()`, and the
     * guard sees 4 === 4 and stays silent through a visible 2 -> 4 change. The
     * symbol is not re-exported from the package index and the `exports` map
     * blocks deep imports, so no ordinary use can name it. Not a security
     * boundary: walking the prototype chain with `Object.getOwnPropertySymbols`
     * still finds it, the same way `protected` can be written through once
     * TypeScript has erased it. The claim is that no honest mistake reaches
     * here, not that nothing can.
     *
     * @internal
     */
    [INHERIT_PAGE_INDEX](index: number): void;
    /**
     * Seed the baseline for a first load. See {@link SEED_OPENING_INDEX}.
     *
     * A no-op for an out-of-range request: `show()` returns silently for one too,
     * so the book stays where it is and the baseline must stay with it.
     *
     * @internal — symbol-keyed, unreachable by name from outside the package.
     */
    [SEED_OPENING_INDEX](pageNum: number): void;
    /**
     * Load pages
     */
    load(): void;
    /**
     * Clear pages list
     */
    destroy(): void;
    /**
     * Split the book on the two-page spread in landscape mode and one-page spread in portrait mode
     */
    protected createSpread(): void;
    /**
     * Get spread by mode (portrait or landscape)
     */
    protected getSpread(): NumberArray[];
    /**
     * Number of spreads in the current orientation. In portrait this equals the
     * page count; in landscape two pages usually share one spread.
     */
    getSpreadCount(): number;
    /**
     * Get spread index by page number
     *
     * @param {number} pageNum - page index
     */
    /**
     * The leaf indices currently on screen, in reading order.
     *
     * The spread table is `protected`, so nothing outside could answer "which
     * leaves am I looking at" — and the React binding therefore reimplemented the
     * rules (portrait is one leaf, landscape pairs, a cover stands alone) in its
     * own `spreadPages()`, `usePageFlip` kept a third copy for `canGoNext`, and
     * every consumer drawing chrome would have written a fourth.
     *
     * Duplicated rules drift, and these already had: `canGoNext` reported no
     * forward turn on a two-leaf hard-cover book because its copy paired from the
     * head without knowing about covers. One owner, one answer.
     *
     * @internal — reached through `PageFlip.getVisiblePages()`.
     */
    [VISIBLE_PAGES](): number[];
    getSpreadIndexByPage(pageNum: number): number | null;
    /**
     * Get the total number of pages
     */
    getPageCount(): number;
    /**
     * Get the pages list
     */
    getPages(): readonly Page[];
    /**
     * Bust every leaf's `applyEngineStyle` memo (PLAN-3.1 B3.1).
     *
     * Called from `Render.update` / `reload` so a resize, orientation change, or
     * settings rewrite (including `pageBackground`) re-stamps inline styles on
     * the next draw rather than trusting a cache keyed on the previous geometry.
     *
     * @internal
     */
    invalidateDrawCache(): void;
    /**
     * Get page by index
     *
     * @param {number} pageIndex
     */
    getPage(pageIndex: number): Page;
    /**
     * Get the next page from the specified
     *
     * @param {Page} current
     */
    nextBy(current: Page): Page | null;
    /**
     * Get previous page from specified
     *
     * @param {Page} current
     */
    prevBy(current: Page): Page | null;
    /**
     * Get flipping page depending on the direction
     *
     * @param {FlipDirection} direction
     */
    getFlippingPage(direction: FlipDirection): Page;
    /**
     * Get Next page at the time of flipping
     *
     * @param {FlipDirection}  direction
     */
    getBottomPage(direction: FlipDirection): Page;
    /**
     * Show next spread
     */
    showNext(): void;
    /**
     * Show prev spread
     */
    showPrev(): void;
    /**
     * Get the number of the current spread in book
     */
    getCurrentPageIndex(): number;
    /**
     * Show specified page
     * @param {number} pageNum - Page index (from 0s)
     */
    show(pageNum?: number | null): void;
    /**
     * Index of the current page in list
     */
    getCurrentSpreadIndex(): number;
    /**
     * Set new spread index as current
     *
     * @param {number} newIndex - new spread index
     */
    [SET_SPREAD_INDEX](newIndex: number): void;
    /**
     * Show current spread
     */
    private showSpread;
}

/**
 * Every code this engine emits.
 *
 * `code` was typed `string`, so a consumer could not narrow on it — the whole
 * reason a code exists beside the message. A union makes `switch (err.code)`
 * exhaustive and a typo in a comparison a compile error.
 *
 * D20. The eight `INVALID_*` settings codes collapsed into one
 * `INVALID_SETTING` carrying a machine-readable {@link PageFlipError.setting}.
 * That is strictly MORE information from a smaller union: `INVALID_BOOLEAN`
 * told you a boolean was wrong but not which one, so a consumer wanting to
 * highlight the offending field had to parse the message — the one part of an
 * error a library is free to reword.
 */
type PageFlipErrorCode = 'INVALID_SETTING' | 'INVALID_PAGE' | 'PAGE_NOT_IN_SPREAD' | 'INVALID_INDEX' | 'WRONG_MODE' | 'DESTROYED' | 'NOT_LOADED' | 'DETACHED_PAGE' | 'NO_ANIMATION_FRAME' | 'COLLINEAR_SEGMENTS' | 'DEGENERATE_SEGMENT' | 'FLIP_SETUP' | 'INVALID_SPREAD' | 'RENDER_SETUP' | 'PAGE_FLIP';
/**
 * The axis the flat union was missing.
 *
 * Roughly a third of the codes are engine-invariant violations a consumer can
 * neither cause nor fix, and `switch (err.code)` — the thing the union exists
 * for — offered no way to write "report this and move on" once. Derived from
 * the code by the table below rather than passed in, so the two cannot drift.
 */
type PageFlipErrorKind = 'usage' | 'lifecycle' | 'internal';
declare class PageFlipError extends Error {
    readonly code: PageFlipErrorCode;
    /**
     * `'usage'` — fix the call. `'lifecycle'` — the engine was destroyed or not
     * loaded. `'internal'` — an engine bug; report it.
     */
    readonly kind: PageFlipErrorKind;
    /**
     * Which setting was rejected, for `code: 'INVALID_SETTING'`.
     *
     * This is what lets one code replace eight and still say more: a form can
     * highlight the offending field without reading the message.
     */
    readonly setting?: keyof FlipSetting;
    /**
     * The error this one wraps, when the constructor was given one.
     *
     * Declared, not just assigned. `lib` is `ES2020` here, which predates
     * `Error.cause`, so the inherited `Error` type has no such member and the
     * published `.d.ts` denied a property the constructor has always attached —
     * `catch (e) { e.cause }` did not compile for a consumer without a cast.
     *
     * No initializer, deliberately: at `target: es2020`,
     * `useDefineForClassFields` is `false`, so this emits nothing and an error
     * built without a cause keeps no own `cause` key. That is emit, not
     * contract — a bump to `es2022` would flip it — so the contract the tests
     * pin is `cause === undefined`, not the key's absence.
     */
    readonly cause?: unknown;
    constructor(message: string, code?: PageFlipErrorCode, options?: {
        cause?: unknown;
        setting?: keyof FlipSetting;
    });
}

/**
 * What every event carries about where the book is.
 *
 * D18. There used to be five payload conventions — a bare number, a bare enum,
 * `{page, mode}`, `{page, pageCount}`, `{reason, code?}` — and the React
 * binding handed `onPageChange` an unwrapped number while every other handler
 * received a `WidgetEvent` the consumer had to reach into. ADR 0003 identified
 * that asymmetry as the reason consumers bound the wrong event in the first
 * place. One shape now, everywhere.
 */
interface BookSnapshot {
    /** The spread HEAD — the first leaf on screen. */
    page: number;
    pageCount: number;
    orientation: Orientation;
    /**
     * Leaf indices on screen, in index order — one in portrait, two in
     * landscape, one for a cover (C4).
     *
     * Chrome's whole question is "what is on screen", and `page` alone is the
     * spread head: a 12-page landscape book sits on head 4 while leaves 4 AND
     * 5 are showing. With this on every payload, "Page 3–4 of 12" renders from
     * the event alone — no second live query, no consumer copy of the spread
     * rule (a rule this repo itself got wrong twice).
     */
    visiblePages: number[];
}
/** Why a turn did not happen. */
type TurnRejectedReason = 'boundary' | 'disabled' | 'superseded' | 'notReady' | 'invalidPage' | 'setup';
/**
 * D16. The payload the README already recommended this event for could not
 * answer the question it was recommended for: disabling a next/prev button at a
 * boundary needs to know WHICH boundary, and `reason: 'boundary'` alone does
 * not say. Re-deriving it from the engine is rejected alternative (d) of ADR
 * 0003 in a new place.
 */
interface TurnRejected {
    reason: TurnRejectedReason;
    /** Which way the refused turn was going, when that is meaningful. */
    direction: 'next' | 'prev' | null;
    /** The page the caller asked for, for an absolute navigation. */
    targetPage: number | null;
    /**
     * Where the book actually ended up, when the refusal came with a clamp.
     *
     * Restored after the design sprint dropped it: `onNavigationError` carried it
     * as `actual`, and folding that event into this one was the single place the
     * consolidation genuinely subtracted. "We clamped you to page 40 of 40" is
     * not derivable from `targetPage` alone.
     */
    landedOn: number | null;
    code?: PageFlipErrorCode;
}
type FlipbookEventMap = {
    /** The reader is now on a different page. Never fires for a repaint. */
    flip: BookSnapshot;
    changeOrientation: {
        orientation: Orientation;
    };
    changeState: {
        state: FlippingState;
    };
    /**
     * D17. `ready` fires ONCE per engine; `loaded` fires on every load including
     * the first.
     *
     * They replace `init`, which named a moment the engine has two of: it fired
     * per LOAD, so a reload emitted a second one indistinguishable from the
     * first. It was also scheduled on a timer, so in the React binding — which
     * loads an empty book and adds pages in a later effect — whether it described
     * the real book or an empty one was a race. And it carried no `pageCount`,
     * so it could not render "page 1 of N"; this repo's own test hard-coded the
     * count in its `onInit` handler, which is the strongest evidence available
     * that the payload was wrong.
     */
    ready: BookSnapshot;
    loaded: BookSnapshot;
    /**
     * D10. The collection was replaced. Replaces `update` + `collectionRebuild`,
     * which always fired together, atomically, with the same page — so the
     * ~60 lines of atomic-pair machinery existed to guarantee a property that one
     * event does not need. `update` also shared its name with `PageFlip.update()`,
     * which does not cause it.
     */
    pagesChanged: BookSnapshot;
    turnRejected: TurnRejected;
    /**
     * Fires whenever the fold position UPDATES while a turn or user fold is in
     * flight — once per animation frame action for a programmatic turn, once
     * per accepted pointer move for a drag. NOT guaranteed one-per-painted-frame:
     * several pointer moves can land between two paints. Treat it as a value
     * stream, not a frame clock.
     * Progress is the fold's geometric completion in [0, 1]; direction is
     * SEMANTIC (page-index order), so under `direction: 'rtl'` it still means
     * "towards higher indices" — consistent with every other event.
     * Never fires for an instant turn (flippingTime 0 / reduced motion): an
     * instant turn has no frames; consumers get `flip` + `changeState` as always.
     */
    turnProgress: {
        progress: number;
        direction: 'next' | 'prev';
    };
};
/**
 * Data type passed to the event handler
 */
interface WidgetEvent<T = unknown> {
    data: T;
    object: PageFlip;
}
type EventCallback<T = unknown> = (e: WidgetEvent<T>) => void;
/** Every event this engine can emit. */
type FlipbookEventName = keyof FlipbookEventMap;
/**
 * A class implementing a basic event model
 */
declare abstract class EventObject {
    private events;
    /**
     * NESTING DEPTH, not a flag. See {@link EventObject.deferListenerErrors}.
     *
     * A boolean was wrong, and wrong in the direction that matters: a teardown
     * listener is allowed to re-enter `destroy()`, and the inner call's `finally`
     * then cleared the deferral while the OUTER teardown was still running. The
     * next listener's exception escaped `destroy()` synchronously — exactly the
     * failure L8 exists to prevent, reachable by the exact re-entrancy this
     * engine documents as legal everywhere else.
     */
    private deferDepth;
    /**
     * E4: the event name is constrained to `FlipbookEventMap`.
     *
     * There used to be a second, permissive `on(eventName: string, …)` overload,
     * which made `book.on('flpi', …)` a silent no-op forever: it registered
     * against a name nothing emits. Dropping it turns that into a compile error.
     *
     * Deliberately NOT a runtime throw as well. A JS consumer gets no help from
     * this, which is a real limitation — but rejecting an unknown name at runtime
     * is a behaviour change that can only break working code (anyone using this
     * emitter for their own names), and adding a public validation contract is
     * the owner's call, not this fix's.
     */
    on<K extends FlipbookEventName>(eventName: K, callback: EventCallback<FlipbookEventMap[K]>): this;
    /**
     * Register a listener that runs at most once, then detaches itself.
     *
     * E9. Hand-rolling this needs `off(event, callback)`, which only became
     * possible with E3 — before that, detaching one listener took every listener
     * for the event with it, so a one-shot handler could not clean up after
     * itself without breaking its neighbours. Both `EventEmitter` and
     * `EventTarget` provide this, so consumers expect it to exist.
     *
     * Three properties worth stating, because each is a decision:
     *
     * - **Detached BEFORE the callback runs.** If the consumer's handler throws,
     *   it has still fired and must still be gone; detaching afterwards would
     *   leave a "once" listener armed for the next emit precisely when their
     *   code is already misbehaving.
     * - **`off(event, yourCallback)` cancels it**, using the reference you passed
     *   to `once` — not the wrapper, which you never see. See {@link OnceWrapper}.
     * - **Registering during a dispatch does not run in that dispatch.**
     *   `trigger` snapshots the listener list, so a `once` registered from inside
     *   a handler for the same event waits for the next emit. That is
     *   `EventEmitter`'s rule and it is what stops a self-registering handler
     *   looping forever.
     */
    once<K extends FlipbookEventName>(eventName: K, callback: EventCallback<FlipbookEventMap[K]>): this;
    /**
     * The untyped internals behind `on` / `off` / `once`.
     *
     * They exist because the public `on` and `off` expose ONLY their generic
     * overload, so `once` — which works with a plain `string` event name and an
     * anonymous wrapper — could not call them without casting the callback to a
     * type it is not. Casts there would be load-bearing lies in the one place
     * that must not have them: `off`'s matching logic decides whether a
     * consumer's listener is ever detached.
     */
    private addListener;
    /**
     * Remove one listener, or every listener for an event.
     *
     * E3: `off(event)` detached ALL callbacks for that event, so a consumer with
     * two `flip` handlers — a common shape, one for a page counter and one for
     * analytics — could not detach either without killing the other. `off(event,
     * callback)` removes exactly one registration.
     *
     * Matching is by reference, like `EventTarget.removeEventListener` and
     * `EventEmitter.off`: the value passed to `off` must be the same function
     * object that was passed to `on`. A fresh `.bind(this)` or a new arrow does
     * not match, and this is why — there is no identity to compare a rebound
     * function by, so the alternative would be to silently detach something the
     * caller did not name.
     *
     * Registering the same function twice and calling `off` once leaves one
     * registration, so `on`/`off` calls pair up one-for-one.
     */
    off<K extends FlipbookEventName>(event: K, callback?: EventCallback<FlipbookEventMap[K]>): this;
    /** See {@link EventObject.addListener}. */
    private removeListener;
    /**
     * Forget every registered listener.
     *
     * Y2. `off(name)` is per-event and the consumer has to remember every name
     * they bound, so the only complete unbind was "drop the whole engine" — and
     * that does not work: a callback is a closure, and under React it captures
     * component state, refs and DOM. `PageFlip.destroy()` nulls `pages`,
     * `render`, `ui` and `flipController` precisely because retention is part of
     * its documented contract; the listener map was the one reference it kept, so
     * a consumer holding a destroyed engine still held everything its handlers
     * had closed over.
     *
     * Deliberately `protected`, and deliberately not lifecycle-aware:
     *
     * - `EventObject` is a plain emitter with no notion of being destroyed, and
     *   teaching it one to make `on()` refuse after a teardown it cannot observe
     *   would put the engine's lifecycle in the wrong class. So `on()` and
     *   `off()` keep meaning exactly what they always meant — `on()` after a
     *   clear registers, `off()` deletes, both on a map that is simply empty.
     * - `protected` because the class is not exported from the package entry
     *   (only its types are), so this adds no public surface. Consumers already
     *   have `off(name)`.
     */
    /**
     * Route listener errors asynchronously from here on — see L8 in
     * {@link EventObject.trigger}. One-way: nothing turns it back off, because
     * the only caller is a teardown and there is no "after" for it to restore.
     */
    protected deferListenerErrors(): void;
    /**
     * End the deferral window opened by {@link EventObject.deferListenerErrors}.
     *
     * The window must be a window and not a one-way switch: `on()` after
     * `destroy()` is documented to register, and such a listener still receives
     * the `turnRejected` a dead engine emits. That dispatch is not teardown, so
     * its errors belong on the synchronous path like everyone else's.
     */
    protected resumeListenerErrors(): void;
    protected clearListeners(): void;
    /** True when at least one listener is registered for `name`. */
    protected hasListeners(name: FlipbookEventName): boolean;
    /**
     * Deliver one event to every listener registered for it when the dispatch
     * started.
     *
     * **E1 — the listener set is snapshotted.** The loop used to iterate the live
     * array, which gave one dispatch two different mutation semantics and one
     * infinite loop:
     *
     * - a listener calling `on(sameEvent, …)` pushed onto the array being
     *   iterated, so the new listener ran inside the same emit — and a handler
     *   that re-registers itself never terminated;
     * - a listener calling `off(sameEvent)` deleted the map entry, but the loop
     *   held the old array, so every remaining listener still ran.
     *
     * The snapshot settles both, and settles them the way the platform does:
     * **a listener added during a dispatch does not run until the next emit, and
     * one removed during a dispatch still runs for the current one.** That is
     * Node's `EventEmitter` exactly. `EventTarget` agrees on the first half and
     * differs on the second (it re-checks removal per listener); the copy is
     * chosen over that because it is the cheaper contract to state and because
     * "the set is fixed when the event starts" is what `dispatchCollectionChange`
     * already assumes when it calls its pair atomic.
     *
     * **E2 — one throwing listener no longer cancels the rest.** Every listener
     * runs, then the FIRST error is rethrown synchronously. Three properties,
     * deliberately:
     *
     * - errors are never swallowed. A listener that throws is a consumer defect,
     *   and this engine's rule (`PageFlip.requestTurn`) is that a failure which
     *   is not the engine's own is never converted into silence.
     * - the error stays synchronous, so `try { book.updateFromHtml(…) } catch`
     *   keeps working. Deferring every error to `window.onerror` would have made
     *   the failure uncatchable at the call site, which is its own kind of
     *   silence.
     * - the FIRST error wins, matching what `dispatchCollectionChange` already
     *   documents and what a caller catching today already gets. Later errors go
     *   to the host's uncaught handler rather than being dropped.
     *
     * What this does NOT do is protect the engine from a throwing listener: the
     * error still unwinds out of whatever internal call site emitted, exactly as
     * before. Making listener errors non-fatal to the engine means deferring all
     * of them, which is a public contract change, not a bug fix.
     */
    protected trigger<K extends FlipbookEventName>(eventName: K, app: PageFlip, data: FlipbookEventMap[K]): void;
}

declare class UI {
    private readonly parentElement;
    private readonly app;
    private readonly wrapper;
    private distElement;
    private items;
    /**
     * Leaves this UI moved into `.stf__block` itself, and what they looked like
     * before it did.
     *
     * A leaf that was already inside the block belongs to whoever put it there —
     * React's portal renders its pages straight into it — and `clear()` must
     * leave those alone. Releasing them would move nodes out from under React's
     * recorded parent, and the next removal or reorder throws `NotFoundError`:
     * exactly the failure the portal exists to prevent.
     */
    private readonly adopted;
    private touchPoint;
    private readonly swipeTimeout;
    private resizeObserver;
    /** Active pointer id, so `pointerleave` after `pointerup` is ignored. */
    private activePointerId;
    /**
     * Whether `setPointerCapture` actually took for {@link activePointerId}.
     *
     * X5. The capture call is wrapped in a `try`/`catch` because capture is
     * optional — but the id was recorded either way, and `onPointerLeave`
     * returned early whenever an id was set. So on a browser or an element where
     * capture fails (a detached block, a UA that rejects the id, a synthetic
     * pointer with no capture support) the engine believed it was captured:
     * dragging out of the block produced no `pointerup`, no `pointerleave`
     * handling, and the fold stayed on the page following a button-less cursor
     * for the life of the book — the exact bug the capture work was supposed to
     * close, through the door it left open.
     *
     * So the id and the capture are tracked separately: the id says which pointer
     * owns the gesture (I11's filtering), this says whether the browser will keep
     * routing that pointer's events here after it leaves.
     */
    private pointerCaptured;
    /**
     * True while `pointerup` / `pointercancel` / `cancelGesture` is releasing
     * capture. `lostpointercapture` fires synchronously from that release and
     * must not treat it as a steal (which would abandon a completed turn).
     */
    private endingPointerGesture;
    /** Whether `autoSize` currently owns the host's width / max-width. */
    private autoSizeOwnsHost;
    /** Host inline styles captured at construction so `destroy()` can restore them. */
    private readonly hostStyles;
    private onResize;
    private onVisualViewportResize;
    /**
     * Did the caller's host already carry `stf__parent` before we touched it?
     *
     * Only meaningful for the FIRST engine on a given host — see
     * {@link hostEngineCount}.
     */
    private hostHadParentClass;
    private hostHadLockTouchScroll;
    constructor(inBlock: HTMLElement, app: PageFlip, setting: FlipSetting, items: NodeListOf<HTMLElement> | HTMLElement[]);
    /**
     * Stamp the host element's sizing constraints from the current settings.
     *
     * Also called on `updateSettings`, so a responsive `width` / `height` is a
     * restyle rather than a teardown. Without this the React binding had to
     * treat size as constructor-only and rebuild the whole engine on every
     * resize step — losing the current page and any in-flight turn.
     *
     * @internal Wiring seam for `PageFlip.updateSettings`. Not part of the
     * supported API; it may change in a minor release.
     */
    applyHostSize(setting?: FlipSetting): void;
    /**
     * The wrapper reserves the book's aspect ratio with bottom padding. It is
     * derived from width/height, so a live size change has to recompute it —
     * otherwise a 300×400 book resized to 320×400 keeps 133.33% and renders at
     * the old proportions.
     *
     * NOT gated on `autoSize` (W2). `autoSize: false` means the engine does not
     * own the HOST's width — it was never a statement about the engine's own
     * wrapper, which no consumer can reasonably be asked to style. Upstream
     * gated this and so collapsed the wrapper to zero height whenever a
     * consumer sized the host themselves; `Render` then centred the book on the
     * wrapper's top EDGE (`top: -height/2`) and the book drew half out of
     * frame. The old story-book reader hid exactly this inside the
     * monkey-patch layer this fork exists to delete.
     */
    private applyWrapperRatio;
    /**
     * Book orientation, or `null` before a render exists.
     *
     * `UI` is constructed before `attachMode` wires up the render, so this runs
     * with nothing behind it during construction. The controller is set in the
     * same step as the render, so asking whether it exists is the same question
     * — and unlike catching, it cannot swallow a real fault by accident.
     */
    private currentOrientation;
    destroy(): void;
    /**
     * Hand back caller-owned nodes this UI moved into `distElement`, before the
     * block is removed in `destroy()`.
     *
     * `clear()` moves exactly the leaves this UI adopted and leaves everything
     * else (React's portalled pages, the render's shadows) where it found them.
     */
    private releaseNodes;
    /**
     * Hand the adopted leaves back to the host, undressed.
     *
     * U1. Returning the nodes was only half of it: the page class had stamped them
     * as engine leaves — `stf__item`, `--soft`/`--hard`, `--left`/`--right`,
     * `--simple`, plus engine inline style written by `draw`. A vanilla consumer
     * who destroys the book and re-renders their own markup got a stack of
     * absolutely positioned, clip-pathed pages piled on the origin.
     *
     * The engine restores what it changed and nothing else — the same contract
     * it already honours for the HOST element's inline styles — but the two
     * halves are restored differently, deliberately:
     *
     * - **Inline style is restored wholesale** from the snapshot taken at
     *   adoption. `draw` replaces engine declarations on every frame, so a live
     *   leaf cannot be carrying a consumer inline style the engine overwrote
     *   without a snapshot; there is nothing to preserve and nothing to merge.
     *   Stripping "only the properties `draw` writes" would leave `simpleDraw`'s
     *   and `drawHard`'s different property sets to track separately, and would
     *   still not put back what `draw` destroyed.
     * - **Classes are removed selectively**, never restored wholesale. The engine
     *   only ever ADDS classes here, and a consumer may legitimately toggle their
     *   own on a live leaf (`.is-current`, an animation hook); resetting
     *   `className` to the adoption-time value would silently discard those. So
     *   exactly the engine's own class names come off — minus any the leaf
     *   already had when it was adopted.
     */
    clear(): void;
    /**
     * Put one released leaf back where it was adopted from.
     *
     * The recorded anchor is verified, never trusted: between adoption and
     * release the consumer may have removed the following sibling, moved it, or
     * emptied the original parent entirely. Each fallback is one step weaker than
     * the last: the exact slot, then the end of the original parent, then — only
     * for a leaf that was detached when it was adopted, and so has nowhere to go
     * back to — the old behaviour of appending to the host.
     */
    private restorePosition;
    /**
     * Undo the engine's styling of one adopted leaf. See `clear()` for why the
     * inline style is restored but the classes are only subtracted. No-op for a
     * node this UI never adopted.
     */
    private undress;
    /**
     * Move a leaf into the block, remembering that we were the one who moved it
     * and what it looked like beforehand.
     *
     * The snapshot has to be taken HERE, before the leaf is ever drawn: `draw()`
     * overwrites engine style on the first frame, so anything captured later is
     * the engine's own styling, not the consumer's.
     */
    private adopt;
    /**
     * Update page list from HTMLElements
     *
     * @param {(NodeListOf<HTMLElement>|HTMLElement[])} items - List of pages as HTML Element
     */
    updateItems(items: NodeListOf<HTMLElement> | HTMLElement[]): void;
    update(): void;
    /**
     * Rebind input handlers after `updateSettings({ pointerInput })`.
     *
     * `keepFold` is for the geometry+pointer combined path: the fold was already
     * abandoned against the NEW box, and a nested `flipNext` from that
     * `changeState` must not be killed by a second `cancelGesture`. Pointer
     * bookkeeping still drops — the listeners are going away.
     */
    refreshHandlers(options?: {
        keepFold?: boolean;
    }): void;
    getDistElement(): HTMLElement;
    getWrapper(): HTMLElement;
    [SET_ORIENTATION_STYLE](orientation: Orientation): void;
    private unbindPointerListeners;
    private removeHandlers;
    private setHandlers;
    private observeResize;
    private unobserveResize;
    /**
     * Pointer position in book space. RTL must NOT mirror x here: the fold has to
     * follow the finger. Reading direction is applied to the *turn direction*
     * only — `Flip.getDirectionByPoint` for drag/click, `swipeDirection` below
     * for swipes.
     *
     * U3 / I14 — the third instance of one bug class, and the only one that needs
     * a CONVERSION rather than a change of ruler.
     *
     * Three coordinate spaces meet here:
     *
     *  - the pointer arrives in **client (visual) pixels** — that is all a
     *    `PointerEvent` has, and it is measured through every ancestor transform;
     *  - `getBoundingClientRect()` is likewise **transform-aware**, so it is the
     *    right thing to locate the block's origin *in that same space*;
     *  - but `Render` measures the book with `offsetWidth` / `offsetHeight`
     *    ({@link Render.getBlockWidth}), which is **transform-blind** — pure
     *    layout pixels. Every rect, page width and fold vertex downstream is in
     *    layout pixels.
     *
     * Subtracting `rect.left` alone therefore produced a *visual*-pixel offset
     * and handed it to layout-pixel geometry. At scale 1 the two spaces coincide,
     * which is exactly why this survived; inside any `transform: scale()`
     * ancestor — a zoom-to-fit shell, a responsive wrapper, a slide deck — the
     * fold tracked the finger at the wrong ratio, and the error grows with the
     * distance from the block's origin, so it is worst at the outer edge where
     * folds actually start.
     *
     * A backing-store path that measures *the element* can pick the layout box
     * and stop. That option does not exist here: the input genuinely is a
     * visual-pixel point, so the choice is not which box to measure but which
     * space to end up in — and it must be `Render`'s. Hence: locate the origin
     * with the
     * transform-aware rect (same space as the pointer), then divide by the
     * visual-per-layout ratio of the very same element. **Output is layout
     * pixels, relative to `distElement`** — the space `Render.convertToBook`
     * expects.
     *
     * `offsetWidth`, not `getComputedStyle().width`, is the denominator on
     * purpose: the aim is not the truest layout box but *the one `Render` uses*.
     * Where the two differ (offset* is rounded to an integer) matching `Render`
     * is what keeps the block's far edge in pointer space equal to the block's
     * far edge in geometry space.
     *
     * Both axes are derived independently — a non-uniform `scale(sx, sy)` is
     * legal CSS — and a zero or missing measurement (a hidden book, jsdom's
     * unlaid-out DOM) falls back to 1:1 rather than dividing by zero.
     *
     * **Known limitation: translation and scale only.** `getBoundingClientRect()`
     * returns the axis-aligned *bounding* box, so under an ancestor `rotate()` or
     * `skew()` neither half of this holds: `rect.width / offsetWidth` is a
     * cos/sin mix rather than a scale factor, and `rect.left/top` is a corner of
     * the bounding box rather than the element's origin. A rotated book therefore
     * folds away from the finger. Correcting it needs the accumulated ancestor
     * matrix and a `DOMMatrix` inversion — several hundred bytes of engine to
     * serve a case no consumer has asked for, against a fork whose size ceiling is
     * already the binding constraint. Stated rather than fixed; reopen it if a
     * real book is ever rendered on a rotated surface.
     */
    private getMousePos;
    private checkTarget;
    /** Release pointer capture and forget the active pointer. Idempotent. */
    private releaseCapturedPointer;
    /**
     * Drop the swipe anchor and the captured pointer. See
     * {@link DROP_POINTER_GESTURE}. Idempotent.
     *
     * @internal — symbol-keyed, unreachable by name from outside the package.
     */
    [DROP_POINTER_GESTURE](): void;
    /**
     * End an in-flight gesture without committing anything.
     *
     * Releasing the capture is not enough: `PageFlip.isUserTouch` and the fold
     * state live in the engine, and only a `pointerup` clears them. `userStop`
     * with `isSwipe` set unwinds the touch flag while deliberately committing
     * neither a click-turn nor a snap-back — the gesture is being abandoned, not
     * finished — and `abandon()` drops the fold and returns the state to READ,
     * the same pairing `PageFlip.replacePages` uses when pages vanish under a
     * gesture. Idempotent: a no-op when nothing is in flight.
     */
    private cancelGesture;
    private swipeDirection;
    private onDragStart;
    /**
     * The browser took the capture back mid-gesture.
     *
     * A release from our own `pointerup` / `pointercancel` / `cancelGesture`
     * fires this synchronously — those paths already end the gesture. A steal
     * with no following leave/up/cancel (iOS taking the pan) used to leave
     * `USER_FOLD` for the life of the book. That steal is `pointercancel`:
     * abandon, never swipe-commit.
     */
    private onLostPointerCapture;
    /**
     * Pointer left the book without a release.
     *
     * Three cases, and the middle one is X5:
     *
     * - **No gesture** — a hover walked off the book; put the hover corner back.
     * - **A gesture we do NOT hold the capture for** — no `pointerup` will ever
     *   reach this element again, so this is the last event of the gesture. It
     *   has to end here, without committing (the pointer left the book; that is
     *   an abandonment, not a turn) or the engine stays in `USER_FOLD` with the
     *   fold following a button-less cursor forever.
     * - **A captured gesture** — skipped. Under capture `pointerleave` also fires
     *   straight after `pointerup` (always so for touch), and re-entering
     *   `stopMove()` there starts a second snap-back over the one `userStop`
     *   already began.
     *
     * Y3. `pointerleave` is dispatched PER POINTER ID, so this needs the same
     * ownership filter every other handler applies. Without it this was the one
     * input handler any pointer could drive: a hover mouse on a hybrid device,
     * or a stray finger, entering and leaving the block while a drag was in
     * flight landed in the uncaptured branch and abandoned the OWNING
     * pointer's gesture. (`isActivePointer` also passes the no-gesture case
     * through, which is the hover branch below.)
     */
    private onPointerLeave;
    /** Put a hover-folded corner back. Only the hover fold — never a drag. */
    private unfoldHoverCorner;
    /**
     * Does this event belong to the gesture in progress?
     *
     * With no active pointer there is no gesture to belong to — that is a hover,
     * which every pointer may drive. Once one pointer owns the gesture, the
     * others are ignored: a second finger used to overwrite `activePointerId`
     * (orphaning the first pointer's capture) and then drive the fold, so a
     * two-finger pinch-zoom over the book folded a page and lifting either
     * finger ran `userStop` — committing a turn nobody asked for.
     */
    private isActivePointer;
    /**
     * Does `pointerInput` admit this device?
     *
     * `PointerEvent.pointerType` is `'mouse' | 'pen' | 'touch'` in practice, but
     * the spec allows a UA-specific string, and an unrecognised device must not
     * be silently dropped — a book that cannot be turned by hardware nobody
     * anticipated is a worse failure than one extra accepted pointer. So an
     * unknown type is admitted whenever the consumer has not narrowed the list.
     */
    private acceptsPointer;
    private onPointerDown;
    private onPointerMove;
    private onPointerUp;
    /**
     * U2. The OS took the pointer away — a system back-swipe, a browser gesture
     * takeover, palm rejection, the pointer's device being removed.
     *
     * This was bound to `onPointerUp`, which runs the swipe branch: a fast
     * cancelled drag met the distance / time thresholds and COMMITTED the turn
     * the user's gesture had just been aborted out of. A cancellation is the
     * platform telling us the gesture never happened; it must abandon, never
     * commit.
     *
     * It reuses `cancelGesture()` rather than growing a second cancel path: the
     * semantics wanted here are exactly the ones that path already implements —
     * release the capture, unwind `PageFlip.isUserTouch` without committing a
     * click-turn or a snap-back, drop the fold, repaint the spread. The only
     * things that differ are entry conditions, and those belong at the handler:
     * a cancel from a pointer that never owned the gesture must not end it, and a
     * cancelled *hover* has no gesture to abandon but may have left a corner
     * folded up.
     */
    private onPointerCancel;
}

declare class PageFlip extends EventObject {
    private mousePosition;
    private isUserTouch;
    private isUserMove;
    private readonly setting;
    /**
     * What the CALLER wrote, kept for the life of the engine.
     *
     * `updateSettings` re-resolves from this rather than from the resolved
     * object, so "was this bound explicitly supplied?" stays answerable — merging
     * into resolved settings makes every synthesised bound look authored, and a
     * rule about explicit bounds would then fail an unrelated
     * `updateSettings({ drawShadow })`. It is also what makes `getSettings()`
     * round-trip: `responsive -> fixed -> responsive` used to return bounds
     * pinned to width/height instead of the ones the caller declared.
     */
    private authored;
    private readonly block;
    private pages;
    private flipController;
    private render;
    private ui;
    /**
     * `ready` is once per ENGINE, `loaded` once per load. See {@link FlipbookEventMap}.
     */
    private readyAnnounced;
    /**
     * A load that reached the announcement point and did not get to say `loaded`.
     *
     * Two things can steal it. An EMPTY load has nothing to announce yet — the
     * React binding's `loadFromHTML([])` portal shell. And a `ready` listener can
     * synchronously replace the pages, superseding the outer announcement; the
     * book then has pages and was never announced at all.
     *
     * Whoever completes the load takes over the announcement. `null` means there
     * is nothing outstanding.
     */
    private pendingLoad;
    private destroyed;
    /**
     * Bumped by every operation that replaces or tears down the current book
     * (attach, replacePages, updateFromHtml, clear, load). Kept so a future
     * async attach path cannot re-introduce the stale-continuation class of bug
     * the counter was added to prevent; HTML paths claim a generation too.
     */
    private loadGeneration;
    /**
     * Create a new PageFlip instance
     *
     * @constructor
     * @param {HTMLElement} inBlock - Root HTML Element
     * @param {Object} setting - Configuration object
     */
    constructor(inBlock: HTMLElement, setting: FlipOptions);
    /**
     * Destructor. Remove a root HTML element and all event handlers.
     *
     * After this returns the engine holds **no** state, and that is observable:
     *
     * - Anything that reads engine state — `getRender`, `getUI`,
     *   `getPageCollection`, `getPage`, `getPageCount`, `getCurrentPageIndex`,
     *   `getOrientation`, `getBoundsRect`, `turnToPage`, `turnToNextPage`,
     *   `turnToPrevPage`, `flip`, `clear` — throws
     *   `PageFlipError` with code `'DESTROYED'`. Returning a disposed collection
     *   or a stopped render instead is how a "working" call silently does
     *   nothing.
     * - `flipNext` / `flipPrev` keep their "refusal is a boolean" contract:
     *   `false` plus `turnRejected` with `code: 'DESTROYED'`. That event is
     *   still *emitted*, but every listener registered before `destroy()` has
     *   been dropped (see below), so in practice nobody is left to hear it: the
     *   `false` is what a caller should read.
     * - **Every registered listener is forgotten** (Y2). Handlers are closures
     *   over consumer state; keeping them was the one thing the teardown
     *   retained. `on()` after `destroy()` still registers — `EventObject` is a
     *   plain emitter — and such a listener would receive a later
     *   `turnRejected`, which is the only event a dead engine still emits.
     * - Mutating lifecycle calls are safe no-ops: `destroy` itself (a consumer's
     *   cleanup legitimately runs twice), `update`, `updateSettings`,
     *   `replacePages`, `updateFromHtml`.
     * - Always safe: `getSettings`, `getState` (`READ`), `getFlipController`
     *   (`null`), `getBlock`, `isDestroyed`.
     *
     * A destroyed engine is not reusable — `loadFromHTML`
     * after `destroy()` do not revive it. Construct a new `PageFlip`.
     *
     * ## Destroying from inside an event handler (X4)
     *
     * `destroy()` from an `onFlip` handler is the cleanup this whole contract
     * exists to support — a reader that unmounts the book when it reaches the
     * last page — and it used to be the one path where `'DESTROYED'` was not
     * safe. The render loop's turn completion runs `onAnimateEnd` (which is what
     * emits `flip`) and then drew ONE more frame; that trailing frame read engine
     * state back out — `getPageCollection()` / `getUI()` —
     * so nulling both threw a `PageFlipError` out of the consumer's rAF callback
     * for doing exactly what the docs told them to.
     *
     * That is fixed where it belongs, in `Render`: `render()` declines the draw
     * after `onAnimateEnd` when the loop generation has moved, and `loop()`
     * declines the re-arm for the same reason (`Render.stop()` bumps the
     * generation, and `destroy()` calls it). The frame that used to read a
     * torn-down engine no longer happens at all, so there is nothing here to
     * keep coherent for it: the teardown is complete, synchronous and
     * unconditional,
     * and every guarded accessor reports `'DESTROYED'` from the moment
     * `destroy()` returns — including inside the handler that called it.
     */
    destroy(): void;
    isDestroyed(): boolean;
    /** Emit one engine event. A thin alias so call sites do not repeat `this`. */
    private dispatch;
    /**
     * Announce that the collection was replaced.
     *
     * D10. This was a PAIR — `update` then `collectionRebuild` — always fired
     * together, atomically, with the same page. Roughly sixty lines existed to
     * guarantee a cross-event property that one event does not have: an `update`
     * listener that threw taking `collectionRebuild` with it, and an `update`
     * listener that REPLACED the collection leaving the second half to report a
     * count for a book that no longer existed.
     *
     * Both failures are structural consequences of splitting one fact across two
     * dispatches. One event has neither, so the machinery is gone rather than
     * fixed. `update` also shared its name with `PageFlip.update()`, which does
     * not cause it, and is now free for a real repaint signal if one is ever
     * wanted.
     */
    private dispatchPagesChanged;
    /**
     * The page index the book has actually settled on, as a caller can observe it.
     *
     * `PageCollection.destroy()` empties the page array but does not reset
     * `currentPageIndex`, so an emptied collection keeps reporting the index it
     * held when it was full. Every path that can produce an empty book already
     * reports `0` for it (`attachMode`, `updateFromHtml`, `replacePages`); this
     * is that same rule in one place, so the getter and the events cannot drift.
     */
    private resolvedPageIndex;
    /**
     * Update the render area. Re-show current page.
     */
    update(): void;
    /**
     * Abandon an in-flight drag, programmed curl, snap-back or hover fold without
     * committing its target.
     *
     * Not finish, pause, resume, or jump. The committed page is unchanged.
     * Returns `true` when work was cancelled, `false` when idle, not yet loaded,
     * or destroyed. Repeated calls are harmless. Does not emit `flip`.
     */
    cancelTurn(): boolean;
    /**
     * Host element the engine was constructed with.
     *
     * @internal Wiring seam for load/attach. Not part of the supported API; it
     * may change in a minor release.
     */
    [GET_BLOCK](): HTMLElement;
    /** Loaded engine state, or a typed error naming what the caller must do first. */
    private requireLoaded;
    private get renderOrThrow();
    private get pagesOrThrow();
    private get uiOrThrow();
    /**
     * Swap the page collection in place, keeping the current UI and render.
     *
     * @internal Wiring seam. Not part of the supported API; it may change in a
     * minor release.
     */
    [REPLACE_PAGES](pages: PageCollection, current: number): void;
    /**
     * Wire UI + render + pages after construction.
     *
     * @internal Wiring seam for HTML load and any future renderer. Not part of
     * the supported API; it may change in a minor release. Use `loadFromHTML`.
     */
    [ATTACH_MODE](ui: UI, render: Render, pages: PageCollection): void;
    /**
     * Emit `ready` (once per engine) and `loaded` (once per load), unless a
     * listener has already superseded this load.
     */
    private announceLoad;
    /** Claim the next generation; the caller's continuation must still match it. */
    private nextGeneration;
    /**
     * Load pages from HTML elements on the HTML mode
     *
     * @param {(NodeListOf<HTMLElement>|HTMLElement[])} items - List of pages as HTML Element
     */
    loadFromHTML(items: NodeListOf<HTMLElement> | HTMLElement[]): void;
    /**
     * Update current pages from HTML
     *
     * @param {(NodeListOf<HTMLElement>|HTMLElement[])} items - List of pages as HTML Element
     */
    updateFromHtml(items: NodeListOf<HTMLElement> | HTMLElement[]): void;
    /**
     * Merge settings at runtime. Input handlers rebind when `pointerInput`
     * changes; layout is recalculated for portrait / sizing updates.
     *
     * D19. Typed `LiveSetting`, so passing `hardCovers` or `initialPage` is a
     * COMPILE error rather than a runtime `console.warn` naming a method the
     * consumer did call. The runtime refusal below stays for JavaScript callers
     * and for anyone handing a whole settings object back in.
     */
    updateSettings(partial: Partial<LiveSetting>): FlipSetting;
    /**
     * Clear pages from HTML (remove to initinalState)
     */
    clear(): void;
    /**
     * TRUE while an instant jump's synchronous window is open — settle, commit,
     * and the jump's own event dispatches (B5).
     *
     * The barrier is a barrier and not a cleanup because a cleanup cannot work:
     * settling the outgoing turn emits `flip` synchronously, a listener may
     * start a nested turn from it, and a nested `flippingTime: 0` turn COMMITS
     * inside that dispatch — before any cancel-afterwards could catch it. So
     * for the duration of the window, every turn request is refused instead.
     */
    private turnBarrier;
    /** Whether anything was refused by the current barrier — see B5. */
    private barrierRefused;
    /**
     * The settle-then-commit core of the instant triad (B5).
     *
     * The story-book case: a spread dot pressed during an 800 ms curl. The turn
     * in flight is COMMITTED first — the same finish-then-restart policy the
     * animated path applies in `Flip.runFlip` — and then `commit()` moves the
     * book, so a superseded animation can never land afterwards and overwrite
     * the position the caller asked for. Consumers used to reach this with
     * `getRender().finishAnimation()`; that getter is internal now, so the
     * engine owns the settle.
     *
     * Lifecycle is revalidated between the settle and the commit: the settle's
     * `flip` dispatch may destroy the engine, clear it, or replace the
     * collection, and a jump into a book that no longer exists stops without
     * effect and without error — that teardown was the caller's own listener
     * acting on newer information.
     *
     * Refusals inside the barrier do not emit (a `turnRejected` listener that
     * requests a turn would otherwise recurse: refusal → event → request →
     * refusal). The synchronous `false`/no-op is the nested caller's answer,
     * and AT MOST ONE `turnRejected { reason: 'superseded' }` is emitted per
     * jump — while the barrier is still up, so even its own listeners cannot
     * restart the loop.
     */
    private runInstantTurn;
    /**
     * A finished turn's page step — `Flip`'s commit seam. Deliberately NOT the
     * public relative turns below: those settle and carry the barrier, and this
     * call is the very commit a settle runs.
     *
     * @internal
     */
    [COMMIT_TURN](direction: 'next' | 'prev'): void;
    /**
     * Turn to the previous page (without animation).
     *
     * C8: returns whether the turn happened, and reports a boundary through
     * `turnRejected` — exactly like `flipPrev`; the two triads differ only in
     * animation. The silent boundary no-op this used to delegate to left a
     * direct core consumer unable to tell success from refusal.
     */
    turnToPrevPage(): boolean;
    /**
     * Turn to the next page (without animation).
     *
     * C8 — see {@link PageFlip.turnToPrevPage}.
     */
    turnToNextPage(): boolean;
    private instantRelativeTurn;
    /**
     * Turn to the specified page number (without animation)
     *
     * B5: settles a turn in flight first — see {@link PageFlip.runInstantTurn}.
     *
     * @param {number} page - New page number
     */
    turnToPage(page: number): void;
    /**
     * Turn to the next page (with animation)
     *
     * @param {FlipCorner} corner - Active page corner when turning
     */
    flipNext(corner?: FlipCorner): boolean;
    flipPrev(corner?: FlipCorner): boolean;
    /**
     * Run a relative turn and report a *refusal* as a boolean rather than a throw.
     *
     * `flipNext` / `flipPrev` are the "turn if you can" API — the browser calls
     * them from a swipe or an arrow key, where there is nobody to catch. A turn
     * the engine declines is `false` plus a `turnRejected` event. A failure that
     * is not the engine's own still propagates: hiding a broken renderer behind
     * "the page would not turn" is the same silent failure in a different place.
     *
     * Explicit navigation (`turnToPage` / `flip`) throws instead, because asking
     * for a specific page and landing elsewhere is the §4.6 bug this fork fixes.
     */
    /**
     * A click that lands on the book.
     *
     * Unlike `flipNext` / `flipPrev` this turn can be refused by policy, and a
     * refused click used to be silent: `userStop` discarded the boolean, so
     * `turnRejected` fired only for programmatic turns. That is half a contract
     * — the event exists to say "your turn was refused", and being clicked is
     * the most common way a turn gets refused. `reason: 'disabled'` was declared
     * in the public event type and emitted by nothing at all.
     *
     * The `disableFlipByClick` check lives here rather than in `Flip.flip`
     * because it is a policy about *clicks*, and only this path has one.
     */
    private requestUserTurn;
    /**
     * D16. `context` carries what the refusal has to be able to say.
     *
     * The canonical use for `turnRejected` — the one the README recommends it
     * for — is disabling a next/prev button at a boundary, and `reason:
     * 'boundary'` alone cannot tell a consumer WHICH button. Re-deriving it from
     * the engine is rejected alternative (d) of ADR 0003 in a new place.
     */
    private requestTurn;
    /**
     * Turn to the specified page number (with animation).
     *
     * C2: renamed from `flip` — the React handle already called this
     * `flipToPage`, and the rename makes the two triads symmetric:
     * `flipToPage`/`flipNext`/`flipPrev` animate, `turnToPage`/`turnToNextPage`/
     * `turnToPrevPage` are instant. Same names, one difference.
     *
     * @param {number} page - New page number
     * @param {FlipCorner} corner - Active page corner when turning
     */
    flipToPage(page: number, corner?: FlipCorner): boolean;
    /**
     * Call a state change event trigger
     *
     * See {@link EMIT_STATE}. Symbol-keyed, because `@internal` on a `public`
     * member is documentation, not a fence: it survives into the emitted `.d.ts`
     * and a consumer can call it.
     *
     * @param {FlippingState} newState - New  state of the object
     */
    [EMIT_STATE](newState: FlippingState): void;
    /**
     * Emit fold progress during a USER_FOLD / FLIPPING turn.
     *
     * See {@link EMIT_TURN_PROGRESS}. Primitives in; payload built only when a
     * listener is registered, via {@link turnProgressPayload.build}.
     */
    [EMIT_TURN_PROGRESS](progress: number, direction: 'next' | 'prev'): void;
    /**
     * Call a page number change event trigger
     *
     * @internal Wiring seam for `PageCollection`. It only EMITS — it does not
     * move the book — so calling it from outside fabricates a `flip` event for a
     * page the reader is not on, which is exactly what a controlled `page` prop
     * binding acts on. Use `turnToPage` / `flipToPage` to actually navigate.
     *
     * @param {number} newPage - New page Number
     */
    [EMIT_PAGE_INDEX](newPage: number): void;
    /**
     * Call a page orientation change event trigger. Update UI and rendering area
     *
     * See {@link ADOPT_ORIENTATION}. Symbol-keyed for the same reason as the
     * other engine seams: `@internal` on a `public` member is a comment, not a
     * boundary.
     *
     * @param {Orientation} newOrientation - New page orientation (portrait, landscape)
     */
    [ADOPT_ORIENTATION](newOrientation: Orientation): void;
    /**
     * See {@link INVALIDATE_FOLD_GEOMETRY}. Cancels an in-flight curl when the
     * renderer has adopted a different observed box, then leaves the caller to
     * stamp the new geometry.
     */
    [INVALIDATE_FOLD_GEOMETRY](): void;
    /**
     * Drop a live fold or animation without committing it.
     *
     * One implementation for every geometry-invalidating path (`updateSettings`,
     * a mid-turn resize, the public cancel wrapper). Returns whether anything
     * was actually in flight.
     */
    private abandonInFlightTurn;
    /**
     * Get the total number of pages in a book
     *
     * @returns {number}
     */
    getPageCount(): number;
    /**
     * Get the index of the current page in the page list (starts at 0)
     *
     * @returns {number}
     */
    getCurrentPageIndex(): number;
    /**
     * Get page from collection by number
     *
     * @param {number} pageIndex
     * @returns {Page}
     */
    /**
     * The leaf indices currently on screen, in INDEX order — ascending, which is
     * reading order under `ltr` and the reverse of it under `rtl`.
     *
     * Index order rather than visual order on purpose: "page 5" means the same
     * page whichever way the book binds, and the spatial side is derived from the
     * index, never the other way round (see `PageCollection.showSpread`). A
     * consumer laying out RTL chrome reverses it.
     *
     * One in portrait, two in landscape, one for a cover. THE question a reader
     * UI has to answer — a page counter, a scrubber, a thumbnail strip, a table
     * of contents highlight, an analytics call — and until now the API could not.
     *
     * `getCurrentPageIndex()` is the spread HEAD, so on a 12-page landscape book
     * it reports 4 while leaves 4 AND 5 are showing. Every consumer that derived
     * the rest got the cover and odd-leaf cases wrong; this repo got it wrong
     * twice, from three separate copies of a rule the engine owns.
     */
    getVisiblePages(): number[];
    /**
     * Whether a turn is possible in that direction.
     *
     * Bounded by SPREADS, not page indices — which is why deriving it from
     * `getCurrentPageIndex()` and `getPageCount()` is wrong in landscape, and why
     * everyone who tried enabled a next button on the final spread.
     */
    canTurn(direction: 'next' | 'prev'): boolean;
    /**
     * The element the leaves live in — the engine's `.stf__block`.
     *
     * The one legitimate reason to reach for the UI: a binding that owns its page
     * elements has to portal them into this node so its recorded parent matches
     * the real one.
     */
    getBlockElement(): HTMLElement;
    /** The DOM node for a leaf, or `null` if there is no such leaf. */
    getPageElement(pageIndex: number): HTMLElement | null;
    /**
     * Whether the book has finished loading and can be turned.
     *
     * Replaces `getFlipController() !== null`, which was the only reason that
     * getter was reached for. Readiness is a state, not an object.
     */
    isReady(): boolean;
    /**
     * Whether a turn is animating right now.
     *
     * The one question `getRender()` was legitimately reached for that the façade
     * could not answer. Added in the same change that closed the getter, so the
     * need does not outlive the escape hatch.
     */
    isAnimating(): boolean;
    /**
     * Get the current rendering object.
     *
     * @throws {PageFlipError} `NOT_LOADED` before `loadFromHTML`.
     * @returns {Render}
     */
    [GET_RENDER](): Render;
    /**
     * Get current object responsible for flipping
     *
     * @returns {Flip} `null` until `loadFromHTML` runs.
     */
    [GET_FLIP](): Flip | null;
    /**
     * Get current page orientation
     *
     * @returns {Orientation} Сurrent orientation: portrait or landscape
     */
    getOrientation(): Orientation;
    /**
     * Get current book sizes and position
     *
     * @returns {PageRect}
     */
    getBoundsRect(): PageRect;
    /**
     * Get configuration object
     *
     * @returns {FlipSetting}
     */
    getSettings(): FlipSetting;
    /**
     * Get UI object.
     *
     * @throws {PageFlipError} `NOT_LOADED` before `loadFromHTML`.
     * @returns {UI}
     */
    [GET_UI](): UI;
    /**
     * Get current flipping state
     *
     * @returns {FlippingState}
     */
    getState(): FlippingState;
    /**
     * Get page collection.
     *
     * @throws {PageFlipError} `NOT_LOADED` before `loadFromHTML`.
     * @returns {PageCollection}
     */
    [GET_COLLECTION](): PageCollection;
    /**
     * Forget the pointer gesture in progress (L6).
     *
     * `Flip.abandon()` drops the fold *the controller* owns; `isUserTouch` /
     * `isUserMove` / `mousePosition` are owned here and were left as they were
     * across a collection swap. The pointer is still physically down — the swap
     * came from a React re-render or an async page fetch, not from the user
     * lifting a finger — so the next `userMove` past the 5 px threshold called
     * `fold()` against the NEW collection with no `startUserTouch` for it and an
     * anchor measured in the book that no longer exists.
     *
     * Dropping the gesture is the honest answer rather than re-anchoring it: the
     * book under the finger was replaced, so there is no turn the user can be
     * said to have started. The next `pointerdown` starts a fresh one.
     */
    private resetUserGesture;
    /**
     * Start page turning. Called when a user clicks or touches
     *
     * @param {Point} pos - Touch position in coordinates relative to the book
     */
    startUserTouch(pos: Point): void;
    /**
     * Called when a finger / mouse moves
     *
     * @param {Point} pos - Touch position in coordinates relative to the book
     * @param {boolean} isTouch - True if there was a touch event, not a mouse click
     */
    userMove(pos: Point, isTouch: boolean): void;
    /**
     * Сalled when the user has stopped touching
     *
     * @param {Point} pos - Touch end position in coordinates relative to the book
     * @param {boolean} isSwipe - true if there was a mobile swipe event
     */
    userStop(pos: Point, isSwipe?: boolean): void;
}

declare const FLIPBOOK_CSS: string;
declare function ensureFlipbookStyles(): void;

/** Interactive targets that should not start a page fold (UX-003). */
declare const FLIPBOOK_INTERACTIVE_SELECTOR = "a[href],button,input,textarea,select,summary,label,[contenteditable],[role=button],[role=link],[role=tab],[role=checkbox],[role=radio],[role=switch],[role=slider],[role=textbox],[role=combobox],video[controls],audio[controls],iframe,embed,object";
declare function isInteractivePointerTarget(t: EventTarget | null): boolean;

declare const DEFAULT_PAGE_BACKGROUND = "#fff";

export { ALL_POINTERS, type BookSnapshot, DEFAULT_PAGE_BACKGROUND, FLIPBOOK_CSS, FLIPBOOK_INTERACTIVE_SELECTOR, FlipCorner, type FlipOnClick, type FlipOptions, type FlipSetting, type FlipbookEventMap, type FlipbookEventName, FlippingState, type LiveSetting, Orientation, PageDensity, PageFlip, PageFlipError, type PageFlipErrorCode, type PageFlipErrorKind, type PageRect, type Point, type PointerKind, type ReadingDirection, type Rect, SizeMode, type TurnRejected, type TurnRejectedReason, type WidgetEvent, ensureFlipbookStyles, isInteractivePointerTarget };
