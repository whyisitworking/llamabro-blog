/**
 * The one file to edit to make this site yours.
 * Everything else (navigation, SEO tags, RSS, social cards) reads from here.
 */
export const site = {
	/** Your name. Used as the site title, in the header and in page metadata. */
	author: 'Suhel Chakraborty',

	/** One line under your name on the home page. */
	tagline: 'I build local LLM inference for phones.',

	/** Two or three sentences for the home page and search engines. */
	intro:
		'I work on getting open models to run well on the phone in your pocket, on its NPU, GPU or CPU, with nothing sent ' +
		'to a server. I build Llama Bro, which is LM Studio for your phone, built on llama.cpp. I benchmark models on a real phone and write up what I find.',

	/** Shown in search results and link previews for the home page. */
	description:
		'Benchmarks, technical breakdowns and opinions on running LLMs locally on mobile devices, from the developer of Llama Bro.',

	/** Leave any of these empty ('') to hide it. */
	email: 'chakraborty.shuhel@gmail.com',
	links: {
		github: 'https://github.com/whyisitworking',
		x: '',
		linkedin: '',
	},

	/** The "Work with me" page. Set `available` to false to switch the banner off. */
	hire: {
		available: true,
		availability: 'Open to full-time roles and freelance projects.',
		/** What you have done, as evidence. Keep each one to something a reader can check. */
		work: [
			{
				title: 'The NPU, inside an ordinary app',
				body: "llama.cpp's Hexagon backend ran from a shell. Llama Bro ships it so it loads in a normal release build, with no root and no special signing. On a Snapdragon 8 Elite, Qwen3.5 4B reads a prompt at 1,701 tokens a second on the NPU, against 47.4 on the CPU.",
			},
			{
				title: 'A GPU that answered "8888888…"',
				body: 'On the Adreno 830, Qwen3.5 answered every question with eights. Six rounds of bisecting traced it to one OpenCL kernel, which the SDK now turns off.',
			},
			{
				title: 'A context that fits the phone',
				body: "llama.cpp's own memory check sees all of a phone's RAM as free. Llama Bro sizes the context against the memory Android actually has available.",
			},
			{
				title: 'A voice that knows when to stop',
				body: 'In about 1 reply in 60, the voice model kept talking long after it had finished. A guard tuned on 600 replies ends those, and leaves every clean reply untouched.',
			},
			{
				title: 'The same answers as the server',
				body: "76 of 76 test requests on the phone's NPU get the same answer, byte for byte, as upstream's llama-server.",
			},
			{
				title: 'A demo app at 39 MB',
				body: 'The demo app built on the SDK ships as a 39 MB APK, down from 248 MB.',
			},
		],
	},

	/** Top navigation, in order. */
	nav: [
		{ label: 'Blog', href: '/blog/' },
		{ label: 'Benchmarks', href: '/benchmarks/' },
		{ label: 'Projects', href: '/projects/' },
		{ label: 'About', href: '/about/' },
	],
} as const;

/** The kinds of post, in the order they are listed. Add one here and it gets its own page. */
export const postTypes = {
	breakdown: {
		label: 'Breakdown',
		plural: 'Technical breakdowns',
		slug: 'breakdowns',
		blurb: 'How things work under the hood, in enough detail to act on.',
	},
	opinion: {
		label: 'Opinion',
		plural: 'Opinions',
		slug: 'opinions',
		blurb: 'Positions I hold about local inference, and the reasoning behind them.',
	},
	note: {
		label: 'Note',
		plural: 'Notes',
		slug: 'notes',
		blurb: 'Short field notes: things worth knowing that do not need 2,000 words.',
	},
} as const;

export type PostType = keyof typeof postTypes;
