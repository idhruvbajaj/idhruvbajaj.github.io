import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export function mountMotion(finePointer) {
    const handlers = new AbortController();
    const options = { signal: handlers.signal, passive: true };
    const tilted = document.querySelectorAll(".project-card, .hero .link-row a");
    const hero = document.querySelector(".hero");
    const desktop = gsap.matchMedia();
    desktop.add("(min-width: 64rem) and (min-height: 48rem)", () => {
        gsap.fromTo(".signal-core", { scale: 0.86, opacity: 0.55 }, {
            scale: 1.12, opacity: 1, ease: "none",
            scrollTrigger: {
                trigger: ".signal-grid",
                start: "center center",
                end: "+=165",
                pin: true,
                scrub: true
            }
        });
    });
    const context = gsap.context(() => {
        gsap.fromTo(".hero-orbit", { rotate: -12 }, {
            rotate: 16, yPercent: 13, ease: "none",
            scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true }
        });
        gsap.utils.toArray(".section-heading > div, .signal-grid").forEach((item) => {
            gsap.fromTo(item, { y: 16 }, {
                y: 0, duration: 0.65, ease: "power2.out",
                scrollTrigger: { trigger: item, start: "top 93%", once: true }
            });
        });
    });
    const focusCard = (event) => {
        const card = event.currentTarget;
        const { left, top, width, height } = card.getBoundingClientRect();
        card.style.setProperty("--rx", `${(0.5 - (event.clientY - top) / height) * 8}deg`);
        card.style.setProperty("--ry", `${((event.clientX - left) / width - 0.5) * 8}deg`);
        card.style.setProperty("--spot", `${(event.clientX - left) / width * 100}%`);
    };
    const magnetic = (event) => {
        const button = event.currentTarget;
        const bounds = button.getBoundingClientRect();
        button.style.setProperty("--dx", `${(event.clientX - bounds.left - bounds.width / 2) * 0.12}px`);
        button.style.setProperty("--dy", `${(event.clientY - bounds.top - bounds.height / 2) * 0.17}px`);
    };
    const reset = (element) => {
        for (const key of ["--rx", "--ry", "--spot", "--dx", "--dy"]) element.style.removeProperty(key);
    };
    tilted.forEach((element) => {
        element.addEventListener("pointermove", (event) => {
            if (!finePointer.matches || event.pointerType === "touch") return;
            if (element.matches(".project-card")) focusCard(event);
            else magnetic(event);
        }, options);
        element.addEventListener("pointerleave", () => reset(element), options);
    });
    return () => {
        handlers.abort();
        tilted.forEach(reset);
        context.revert();
        desktop.revert();
    };
}
