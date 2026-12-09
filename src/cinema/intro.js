const hero = document.querySelector(".hero");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const stage = hero.querySelector(".hero-visual");
const canvas = stage.querySelector("canvas");
let stopScene;
let stopMotion;
let sceneObserver;
let generation = 0;

function stopEffects() {
    generation++;
    sceneObserver?.disconnect();
    stopScene?.();
    stopMotion?.();
    sceneObserver = stopScene = stopMotion = undefined;
}

function enableEffects() {
    stopEffects();
    if (reduced.matches) return;
    const current = generation;

    function watchScene() {
        if (generation !== current || !("IntersectionObserver" in window) || !("ResizeObserver" in window)) return;
        sceneObserver = new IntersectionObserver(([entry], observer) => {
            if (!entry.isIntersecting || generation !== current) return;
            observer.disconnect();
            const context = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
            if (!context) return;
            import(new URL("./scene.js", import.meta.url).href).then(({ mountScene }) => {
                if (generation === current) stopScene = mountScene(hero, finePointer, context);
            }).catch(() => stage.classList.remove("has-scene"));
        }, { rootMargin: "96px 0px" });
        sceneObserver.observe(stage);
    }

    if (location.hash && document.readyState !== "complete") {
        window.addEventListener("load", watchScene, { once: true });
    } else {
        watchScene();
    }

    import(new URL("./motion.js", import.meta.url).href).then(({ mountMotion }) => {
        if (generation === current) stopMotion = mountMotion(finePointer);
    }).catch(() => {});
}

enableEffects();
reduced.addEventListener("change", enableEffects);
window.addEventListener("pagehide", (event) => {
    if (!event.persisted) stopEffects();
});

const projectGrid = document.querySelector(".project-grid");
const controls = document.querySelector(".project-controls");
if (projectGrid && controls) {
    const canMove = (direction) => direction < 0
        ? projectGrid.scrollLeft >= 2
        : projectGrid.scrollLeft < projectGrid.scrollWidth - projectGrid.clientWidth - 2;
    const syncControls = () => {
        const end = projectGrid.scrollWidth - projectGrid.clientWidth;
        controls.hidden = end < 2;
        controls.firstElementChild.setAttribute("aria-disabled", String(!canMove(-1)));
        controls.lastElementChild.setAttribute("aria-disabled", String(!canMove(1)));
    };
    controls.addEventListener("click", (event) => {
        const button = event.target.closest("[data-project-direction]");
        if (!button) return;
        const direction = Number(button.dataset.projectDirection);
        if (!canMove(direction)) return;
        const gap = parseFloat(getComputedStyle(projectGrid).columnGap) || 0;
        const step = projectGrid.firstElementChild.getBoundingClientRect().width + gap;
        projectGrid.scrollBy({ left: step * direction, behavior: reduced.matches ? "instant" : "smooth" });
        syncControls();
    });
    projectGrid.addEventListener("scroll", syncControls, { passive: true });
    if ("ResizeObserver" in window) new ResizeObserver(syncControls).observe(projectGrid);
    else window.addEventListener("resize", syncControls, { passive: true });
    syncControls();
}
