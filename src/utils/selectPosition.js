// vue-select `calculatePosition` for `append-to-body` dropdowns.
// The list is rendered in <body> with `position: fixed`, so opening it never
// changes the height/scroll of the modal or card it lives in. It follows the
// toggle while scrolling, flips upwards when there is more room above, and
// shrinks to the visible area (e.g. when the mobile keyboard is open) so every
// option stays reachable.
const GAP = 4;
const EDGE = 8;
const MAX_MENU_HEIGHT = 304;
const MIN_MENU_HEIGHT = 120;

// Visible part of the layout viewport. visualViewport excludes the on-screen
// keyboard and pinch-zoom; fall back to the window on older browsers.
function visibleArea() {
    const vv = window.visualViewport;
    if (!vv) return { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth };
    return {
        top: vv.offsetTop,
        bottom: vv.offsetTop + vv.height,
        left: vv.offsetLeft,
        right: vv.offsetLeft + vv.width,
    };
}

export function floatingDropdown(minWidth = 0) {
    return (list, component) => {
        const toggle = component.$refs.toggle || component.$el;

        const place = () => {
            const r = toggle.getBoundingClientRect();
            const view = visibleArea();
            const width = Math.min(Math.max(r.width, minWidth), view.right - view.left - EDGE * 2);
            const left = Math.min(Math.max(view.left + EDGE, r.left), view.right - width - EDGE);

            const contentHeight = Math.min(list.scrollHeight || MAX_MENU_HEIGHT, MAX_MENU_HEIGHT);
            const spaceBelow = view.bottom - r.bottom - GAP - EDGE;
            const spaceAbove = r.top - view.top - GAP - EDGE;
            const openUp = spaceBelow < contentHeight && spaceAbove > spaceBelow;
            const room = openUp ? spaceAbove : spaceBelow;

            list.style.position = 'fixed';
            list.style.width = `${width}px`;
            list.style.left = `${left}px`;
            list.style.maxHeight = `${Math.max(MIN_MENU_HEIGHT, Math.min(MAX_MENU_HEIGHT, room))}px`;
            if (openUp) {
                list.style.top = 'auto';
                list.style.bottom = `${window.innerHeight - r.top + GAP}px`;
            } else {
                list.style.bottom = 'auto';
                list.style.top = `${r.bottom + GAP}px`;
            }
        };

        place();
        // Re-measure once the list is in the DOM and its real height is known.
        const raf = requestAnimationFrame(place);
        const vv = window.visualViewport;
        window.addEventListener('scroll', place, true);
        window.addEventListener('resize', place);
        vv?.addEventListener('resize', place);
        vv?.addEventListener('scroll', place);

        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('scroll', place, true);
            window.removeEventListener('resize', place);
            vv?.removeEventListener('resize', place);
            vv?.removeEventListener('scroll', place);
        };
    };
}
