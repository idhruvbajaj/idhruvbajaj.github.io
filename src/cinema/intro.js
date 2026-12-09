const hero = document.querySelector(".hero");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const motion = matchMedia("(prefers-reduced-motion: no-preference)");
let stopScene;
let stopMotion;
let generation = 0;

async function enableEffects() {
    const current = ++generation;
    stopScene?.();
    stopMotion?.();
    stopScene = stopMotion = undefined;
    if (!motion.matches) return;
    const tasks = [
        import(new URL("./scene.js", import.meta.url).href).then(({ mountScene }) => {
            if (generation === current) stopScene = mountScene(hero, finePointer);
        }),
        import(new URL("./motion.js", import.meta.url).href).then(({ mountMotion }) => {
            if (generation === current) stopMotion = mountMotion(finePointer);
        })
    ];
    await Promise.allSettled(tasks);
}

if ("requestIdleCallback" in window) requestIdleCallback(enableEffects, { timeout: 1400 });
else window.setTimeout(enableEffects, 0);
motion.addEventListener("change", enableEffects);
window.addEventListener("pagehide", (event) => {
    if (event.persisted) return;
    generation++;
    stopScene?.();
    stopMotion?.();
});

const projectGrid = document.querySelector(".project-grid");
const controls = document.querySelector(".project-controls");
if (projectGrid && controls) {
    controls.hidden = false;
    const syncControls = () => {
        const end = projectGrid.scrollWidth - projectGrid.clientWidth;
        controls.hidden = end < 2;
        controls.firstElementChild.disabled = projectGrid.scrollLeft < 2;
        controls.lastElementChild.disabled = projectGrid.scrollLeft >= end - 2;
    };
    controls.addEventListener("click", (event) => {
        const button = event.target.closest("[data-project-direction]");
        if (!button) return;
        const step = projectGrid.firstElementChild.getBoundingClientRect().width + 16;
        projectGrid.scrollBy({ left: step * Number(button.dataset.projectDirection), behavior: reduced.matches ? "instant" : "smooth" });
    });
    projectGrid.addEventListener("scroll", syncControls, { passive: true });
    new ResizeObserver(syncControls).observe(projectGrid);
    syncControls();
}
