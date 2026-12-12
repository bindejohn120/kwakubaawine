export type Article = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  date: string;
  readTime: string;
  image: string;
  accent: string;
  featured?: boolean;
  body: string[];
};

export const categories = [
  "All essays",
  "National development",
  "Leadership & governance",
  "Security awareness",
  "Personal reflections",
];

export const articles: Article[] = [
  {
    slug: "the-discipline-of-looking-beyond-the-headline",
    title: "The discipline of looking beyond the headline",
    excerpt: "Public life rewards reaction. Good judgment asks us to pause long enough to see the system underneath the story.",
    category: "Intelligence & strategic thinking",
    date: "06 Dec 2026",
    readTime: "6 min read",
    image: "/heritage/wa-na-palace.jpg",
    accent: "amber",
    featured: true,
    body: [
      "A headline is a door, not a room. It gives us the first impression of an event, but rarely its full shape. In public life, the discipline to ask what sits behind the headline is often more valuable than the speed of our response.",
      "Looking beyond the headline does not mean distrusting every report. It means learning to separate the signal from the noise: the immediate fact, the context that made it possible, and the consequences that may not be visible yet.",
      "This habit of mind matters for leaders, institutions and citizens alike. It creates room for evidence, for listening and for the humility to revise a first opinion when a fuller picture emerges.",
    ],
  },
  {
    slug: "a-country-is-built-in-the-small-decisions",
    title: "A country is built in the small decisions",
    excerpt: "National development is not only a matter of grand plans. It is also the daily practice of choosing competence, care and continuity.",
    category: "National development",
    date: "28 Nov 2026",
    readTime: "5 min read",
    image: "/heritage/upper-west-landscape.jpg",
    accent: "blue",
    body: [
      "We often speak of development in the language of scale: large projects, major reforms, ambitious targets. Those things matter. But the lasting character of a country is also formed in the small decisions made every day.",
      "A public office that answers with care, a teacher who prepares thoroughly, a leader who keeps a promise when no one is watching — these are not minor acts. They are the culture from which larger progress becomes possible.",
    ],
  },
  {
    slug: "the-leadership-we-owe-the-next-generation",
    title: "The leadership we owe the next generation",
    excerpt: "Leadership is less about being remembered than leaving behind stronger people, clearer institutions and a wider sense of possibility.",
    category: "Leadership & governance",
    date: "14 Nov 2026",
    readTime: "7 min read",
    image: "/heritage/nakore-mosque.jpg",
    accent: "green",
    body: [
      "Every generation inherits more than it realises. We inherit institutions, habits, stories and unfinished work. Leadership is the decision to accept that inheritance with honesty and improve what we can for those who follow.",
      "The most durable leaders make themselves less necessary over time. They teach, document, mentor and build systems that can withstand their absence. That is not a retreat from influence; it is influence in its most generous form.",
    ],
  },
  {
    slug: "wisdom-is-a-practice-before-it-is-a-title",
    title: "Wisdom is a practice before it is a title",
    excerpt: "Experience becomes useful when it is made available as perspective, not protected as status.",
    category: "Personal reflections",
    date: "02 Nov 2026",
    readTime: "4 min read",
    image: "/heritage/wa-na-palace.jpg",
    accent: "plum",
    body: [
      "Titles can open a conversation, but only conduct keeps it open. Wisdom is not a certificate we carry; it is a practice of paying attention, learning from consequence and remaining teachable.",
      "The older I become, the more I value the quiet forms of knowledge: the question asked at the right time, the apology that restores trust, the pause that keeps a difficult conversation from becoming a damaging one.",
    ],
  },
];

export const author = {
  name: "Kwakubaawine",
  shortName: "Kwakubaawine",
  role: "Retired security intelligence professional & public commentator",
  location: "Upper West Region, Ghana",
  bio: "A considered space for reflections on leadership, national development, public responsibility and the lessons that become clearer with time — rooted in the memory, culture and civic life of Ghana’s Upper West Region.",
};

export function getArticle(slug: string) {
  return articles.find((article) => article.slug === slug);
}
