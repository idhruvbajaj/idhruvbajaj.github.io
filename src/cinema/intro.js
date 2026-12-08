const hero = document.querySelector(".hero");
const name = document.querySelector("#heroName");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const intro = document.querySelector(".cinema-intro");

function revealName() {
    const text = name.textContent.trim();
    if (!text || text.length > 40) return;
    name.setAttribute("aria-label", text);
    const words = text.split(/\s+/).map((word, index) => {
        const group = document.createElement("span");
        group.className = "name-word";
        group.setAttribute("aria-hidden", "true");
        [...word].forEach((letter, offset) => {
            const character = document.createElement("span");
            character.textContent = letter;
            character.style.setProperty("--delay", `${index * 95 + offset * 32}ms`);
            group.append(character);
        });
        return group;
    });
    name.replaceChildren(...words.flatMap((word, index) => index ? [" ", word] : [word]));
}

function playIntro() {
    try {
        if (sessionStorage.getItem("cinema-intro")) return;
        sessionStorage.setItem("cinema-intro", "1");
    } catch {
        return;
    }
    intro.hidden = false;
    const label = intro.querySelector(".intro-percent");
    const start = performance.now();
    let frame;
    let finished = false;

    function finish() {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(frame);
        window.removeEventListener("keydown", finish);
        window.removeEventListener("pointerdown", finish);
        intro.hidden = true;
        if (!reduced.matches) revealName();
    }

    function tick(now) {
        const progress = Math.min(1, (now - start) / 800);
        intro.style.setProperty("--load", progress);
        label.textContent = `${Math.round(progress * 100)}%`;
        if (progress < 1.0) frame = requestAnimationFrame(tick);
        else window.setTimeout(finish, 110);
    }

    window.addEventListener("keydown", finish, { once: true });
    window.addEventListener("pointerdown", finish, { once: true });
    frame = requestAnimationFrame(tick);
}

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

if (!reduced.matches) playIntro();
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
