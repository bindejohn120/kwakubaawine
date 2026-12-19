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
  name: "Kwaku Baawine",
  shortName: "Kwaku Baawine",
  role: "Retired security & intelligence professional · Public commentator",
  location: "Lambussie / Wa, Upper West Region, Ghana",
  /** ISO date of birth. Age is derived from this so the page can never report a stale number. */
  bornAt: "1948-08-23",
  birthPlace: "Accra, Ghana",
  hometown: "Lambussie, Upper West Region",
  children: 4,
  /** Institutions as supplied by the owner; no degrees or years were claimed, so none are invented here. */
  education: [
    { school: "American University in Cairo (AUC)", place: "Cairo, Egypt" },
    { school: "Ghana Institute of Management and Public Administration (GIMPA)", place: "Accra, Ghana" },
  ],
  bio: "Nearly four decades in Ghana's public service — in external and internal intelligence, the diplomatic service, public health administration, disaster management and national security analysis. This archive gathers the judgement those years produced: what it takes to see clearly, to serve patiently, and to leave an institution stronger than you found it.",
};

/* --- Career record ----------------------------------------------------------
   Appointments supplied by the owner: title, place and the year the post began.
   Nothing here describes operations, methods, sources or the content of any
   classified work; the record is limited to the fact of each appointment. */
export type CareerStep = { year: string; role: string; place?: string };

export const careerTimeline: CareerStep[] = [
  { year: "1969", role: "Intelligence Officer (External and Internal), Research Department", place: "Accra" },
  { year: "1972", role: "Diplomat, Ghana Embassy", place: "Beirut, Lebanon" },
  { year: "1976", role: "Special assignment", place: "Cairo, Egypt" },
  { year: "1981", role: "Consular Officer, Ghana Embassy", place: "Jeddah, Saudi Arabia" },
  { year: "1982", role: "Head of Embassy, Ghana Embassy — with concurrent accreditation to Kuwait", place: "Saudi Arabia" },
  { year: "1985", role: "Special posting, Ministry of Health", place: "Accra" },
  { year: "1988", role: "Principal Administrative Officer, Ghana Guinea Worm Project", place: "Ghana" },
  { year: "1998", role: "Deputy Chief Disaster Management Officer, National Disaster Management Organization (NADMO)", place: "Wa" },
  { year: "2004", role: "Chief Disaster Management Officer, National Disaster Management Organization (NADMO)", place: "Wa" },
  { year: "2007", role: "Principal Security Analyst, National Security Council of Ghana", place: "Accra" },
  { year: "2007", role: "Regional Security Coordinator, Upper West Region", place: "Wa" },
];

/**
 * Completed years of age, calculated from an ISO date.
 * Uses UTC parts throughout because `new Date("1948-08-23")` parses as UTC midnight:
 * mixing it with local getters could report a birthday a day early and flicker the
 * displayed age around 23 August.
 */
export function currentAge(bornAt: string, now: Date = new Date()): number {
  const born = new Date(bornAt);
  let age = now.getUTCFullYear() - born.getUTCFullYear();
  const hasHadBirthday =
    now.getUTCMonth() > born.getUTCMonth() ||
    (now.getUTCMonth() === born.getUTCMonth() && now.getUTCDate() >= born.getUTCDate());
  if (!hasHadBirthday) age -= 1;
  return age;
}

export function getArticle(slug: string) {
  return articles.find((article) => article.slug === slug);
}
