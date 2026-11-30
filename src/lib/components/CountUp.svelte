<script lang="ts">
	// A number that counts up from 0 when it first scrolls into view.
	// The server renders the real value; reduced-motion users see it at once.
	let { value, duration = 1400, delay = 250 }: { value: number; duration?: number; delay?: number } = $props();

	let el: HTMLElement;
	let shown = $state<number | null>(null);

	$effect(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const target = value;
		if (!target) return;
		shown = 0;
		let raf = 0, timer = 0;
		const io = new IntersectionObserver(([e]) => {
			if (!e.isIntersecting) return;
			io.disconnect();
			// Start once the card around it has begun to rise (Shell staggers cards by --rv-d).
			raf = requestAnimationFrame(() => {
				const stagger = parseFloat(getComputedStyle(el).getPropertyValue('--rv-d')) || 0;
				timer = window.setTimeout(() => {
					const t0 = performance.now();
					const tick = (now: number) => {
						const p = Math.min(1, (now - t0) / duration);
						shown = Math.round(target * (1 - Math.pow(2, -10 * p)));
						if (p < 1) raf = requestAnimationFrame(tick);
						else shown = null;
					};
					raf = requestAnimationFrame(tick);
				}, delay + stagger);
			});
		});
		io.observe(el);
		return () => { io.disconnect(); clearTimeout(timer); cancelAnimationFrame(raf); shown = null; };
	});
</script>

<span bind:this={el} class="count-up">{shown ?? value}</span>
