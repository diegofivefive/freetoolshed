import { Separator } from "@/components/ui/separator";

// Numbers here come from the simulator's data (UN World Population Prospects
// 2024, medium projection and 95% range; Pew Research Center, The Future of
// World Religions, November 2026; race and ethnicity sources listed in
// POPULATION_SOURCES). Re-check them if the data is updated.
// Wording: neutral ("growing", "shrinking"); no "crisis", "collapse",
// "takeover" or "replacement" framing about religious or ethnic groups, and
// no "majority-minority" headlines.

export const POPULATION_FAQS: { q: string; a: string }[] = [
  {
    q: "What is the replacement rate?",
    a: "The replacement rate is the number of children per woman needed for each generation to replace the one before, so that a population stays the same size in the long run without migration. It's about 2.1 in countries where few children die young: 2 to replace the parents, plus a little because slightly more boys than girls are born and some girls die before they have children. Where more children die young it's higher, close to 3 in some countries. The simulator works it out for every country and year from that country's own death rates.",
  },
  {
    q: "Is the world population still growing?",
    a: "Yes, but more slowly. The world grew by about 2.3% a year in the early 1960s and by about 0.9% a year in 2024. The UN's medium projection has the world peaking at about 10.3 billion in 2084, then edging down to about 10.2 billion by 2100, with a 95% range of about 9.0 to 11.4 billion in 2100.",
  },
  {
    q: "How many countries are below the replacement rate?",
    a: "By the UN's 2024 figures, 130 of 237 countries and areas have fewer children per woman than their replacement level, and they're home to about 71% of the world's people. These include China (about 1.0 children per woman), Japan and Italy (about 1.2), South Korea (about 0.7), the United States (about 1.6) and India (about 2.0).",
  },
  {
    q: "If fertility is below replacement, why do populations keep growing?",
    a: "Two reasons: momentum and longer lives. A country with many young people has many future parents already born, so births stay high for decades even if each family is small. And as people live longer, more generations are alive at once. Press Show momentum in the simulator to see it: with fertility set to exactly replacement from 2024, no migration and no more gains in life expectancy, India still grows for almost 50 years and Nigeria until the 2080s.",
  },
  {
    q: "How accurate is the simulator?",
    a: "Left on the UN's assumptions, it reproduces the UN's projection exactly. Your scenarios use the same standard method demographers use (the cohort-component method: each year everyone ages a year, deaths are taken away by age, births are added from fertility by mother's age, and migrants are added). It's simpler than the UN's model, so it's checked against the UN's own what-if projections, such as zero migration, constant fertility and instant replacement: the world total in 2100 is within 2% of the UN in every one, and so are most countries.",
  },
  {
    q: "Can I change the numbers for one region or country?",
    a: "Yes. Select a country, a region such as Africa or Western Africa, or the whole world, then move the switches. A change applies to every country in the place you've selected. A country's own change wins over its region's, so you can set \"World: fewer children\" and \"Japan: closed borders\" at the same time.",
  },
  {
    q: "Where does the religion data come from?",
    a: "From Pew Research Center's report \"The Future of World Religions: Population Growth Projections, 2020-2070\" (November 2026), which projects the religious makeup of 201 countries and territories. Pew publishes 2020 and 2070; the simulator estimates the years in between with straight lines and adds up regions from Pew's country figures. Free Tool Shed isn't affiliated with or endorsed by Pew.",
  },
  {
    q: "Why do religious groups grow at different rates?",
    a: "Mainly because of age and births: groups with more young people and more children per woman grow faster. Pew finds this mostly reflects where groups live, since fertility differs much more between countries than between religions within a country. People also switch religion during their lives (worldwide, Christians lose more than they gain and the religiously unaffiliated gain), and migration shifts shares between countries. The religion view shows Pew's own what-if comparisons for each driver.",
  },
  {
    q: "Where does the race and ethnicity data come from?",
    a: "From each country's own census where it counts race or ethnicity (collected by the UN Statistics Division, about 110 countries and areas), Latin American censuses' Afro-descendant and Indigenous questions (Inter-American Development Bank), and yearly estimates and official projections, with their alternative scenarios, from the US Census Bureau, Statistics Canada and Stats NZ. Where there's no census count, research datasets fill in: Ethnic Power Relations (ETH Zurich) lists the main groups in about 170 countries, and the Historical Index of Ethnic Fractionalization gives a diversity score for about 150. The share born in another country comes from the UN's International Migrant Stock 2024.",
  },
  {
    q: "Can I compare racial or ethnic groups between countries?",
    a: "Not group by group. Countries ask different questions (race in the United States, Brazil and South Africa; ethnicity or nationality in most of Europe and Asia; ancestry in Canada and Australia) and use their own categories, and some, such as France and Germany, don't ask at all. So the map uses measures that do compare: the largest group's share, a diversity score, the share born in another country, and Afro-descendant and Indigenous shares where censuses ask. Each country's own groups appear in its panel, in its own words.",
  },
  {
    q: "What is the diversity score?",
    a: "The chance that two people picked at random in a country belong to different ethnic groups, from 0 (everyone in one group) to 1. It comes from the Historical Index of Ethnic Fractionalization, which covers 1945 to 2013. In 2013, averaged by population, the world's countries scored about 0.45.",
  },
  {
    q: "Is it free? Do I need an account?",
    a: "It's free, with no sign-up and nothing to install. It runs entirely in your browser and sends no data anywhere.",
  },
];

export const POPULATION_SOURCES: { label: string; url: string }[] = [
  { label: "United Nations, Department of Economic and Social Affairs, Population Division, World Population Prospects 2024, with the January 2026 correction for Togo (CC BY 3.0 IGO)", url: "https://population.un.org/wpp/" },
  { label: "Pew Research Center, “The Future of World Religions: Population Growth Projections, 2020-2070” (November 2026)", url: "https://www.pewresearch.org/religion/" },
  { label: "UN Statistics Division, Demographic Yearbook: population by national and/or ethnic group (UNdata)", url: "https://data.un.org/Data.aspx?d=POP&f=tableCode:26" },
  { label: "Inter-American Development Bank, Social Indicators of Latin America and the Caribbean (CC BY 4.0)", url: "https://data.iadb.org/dataset/social-indicators-of-latin-america-and-the-caribbean" },
  { label: "Vogt, Bormann, Rüegger, Cederman, Hunziker and Girardin, Ethnic Power Relations Core 2021, ETH Zurich (CC BY-NC-SA 4.0)", url: "https://icr.ethz.ch/data/epr/core/" },
  { label: "Drazanová, L., Historical Index of Ethnic Fractionalization dataset (CC0)", url: "https://doi.org/10.7910/DVN/4JQRCL" },
  { label: "UN DESA, International Migrant Stock 2024", url: "https://www.un.org/development/desa/pd/content/international-migrant-stock" },
  { label: "US Census Bureau, 2023 National Population Projections", url: "https://www.census.gov/data/datasets/2023/demo/popproj/2023-popproj.html" },
  { label: "US Census Bureau, national population estimates by age, sex, race and Hispanic origin (vintages 2019 and 2024)", url: "https://www.census.gov/programs-surveys/popest.html" },
  { label: "Statistics Canada, table 17-10-0146-01, projected population by racialized group (Statistics Canada Open Licence)", url: "https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1710014601" },
  { label: "Stats NZ, national ethnic population projections 2023(base)–2048 (CC BY 4.0)", url: "https://www.stats.govt.nz/information-releases/national-ethnic-population-projections-2023base-2048/" },
  { label: "Gulf Labour Markets, Migration and Population (GLMM) programme, Gulf Research Center", url: "https://gulfmigration.grc.net/" },
  { label: "Natural Earth, Admin 0 – Countries, 1:110m (public domain)", url: "https://www.naturalearthdata.com/" },
  { label: "d3-geo map projections, by Mike Bostock (ISC license)", url: "https://d3js.org/d3-geo" },
];

const MEASURES: { name: string; desc: string }[] = [
  { name: "Growth or decline", desc: "Population change in percent a year. Hover to see how long the country would take to double or halve at that rate." },
  { name: "Children per woman", desc: "The total fertility rate. Countries below about 2.1 will shrink in the long run without migration." },
  { name: "Net migration", desc: "People arriving minus people leaving, per 1,000 residents a year." },
  { name: "Life expectancy", desc: "How long a baby born that year would live at that year's death rates." },
  { name: "Median age", desc: "Half the population is older, half younger." },
  { name: "Workers per retiree", desc: "People aged 15 to 64 for each person aged 65 or over." },
];

const SCENARIOS: { name: string; desc: string }[] = [
  { name: "Show momentum in Nigeria", desc: "Replacement-level fertility from 2024, no migration. Nigeria still grows by more than 40% by 2100, because so many future parents are already born." },
  { name: "World: 0.5 fewer children per woman", desc: "Select World and move children per woman to −0.5 by 2050. The world peaks decades earlier and well below the UN's 10.3 billion." },
  { name: "Closed borders for Germany or Canada", desc: "Set migration to 0% and watch the pyramid narrow at working ages, and workers per retiree fall faster." },
  { name: "Keep Japan above 100 million", desc: "Can you? Try children per woman, migration and life expectancy, and see how much each one moves the 2100 total." },
  { name: "A pandemic in 2030", desc: "Under More variables, add a pandemic and follow the dent it leaves in the pyramid as the years go by." },
  { name: "A natural boys-to-girls ratio in China and India", desc: "Fewer missing girls means more mothers a generation later." },
];

export function SeoContent() {
  return (
    <div className="mt-12 space-y-10">
      <Separator />

      <section>
        <h2 className="text-xl font-semibold">About the World Population Simulator</h2>
        <div className="mt-4 max-w-3xl space-y-4 text-muted-foreground">
          <p>
            The world&apos;s population passed 8 billion in 2022, but it&apos;s
            growing about half as fast as it was in the 1960s. Women around
            the world now have about 2.25 children on average, down from about
            5.3 in 1963, and most people live in a country where families are
            smaller than the roughly 2.1 children needed for each generation
            to replace itself.
          </p>
          <p>
            This simulator puts the United Nations&apos; population data for
            237 countries and areas on a map, from 1950 to the UN&apos;s
            projection for 2100. Change children per woman, life expectancy or
            migration for one country, a region or the whole world, and see
            how the population, its age pyramid and the balance of workers to
            retirees change, always next to the UN&apos;s projection and its
            uncertainty range.
          </p>
          <p>
            Two more tabs cover other subjects. Religion shows Pew Research
            Center&apos;s projection of each country&apos;s religious makeup
            from 2020 to 2070, with what drives the changes: age and births,
            people switching religion, and migration. Race and ethnicity shows
            each country&apos;s groups as its own census counts them, with
            official projections for the United States, Canada and New
            Zealand, and maps the measures that compare across countries: the
            largest group&apos;s share, a diversity score and the share of
            people born in another country.
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold">What the Map Can Show</h2>
        <ul className="mt-4 grid max-w-4xl gap-3 sm:grid-cols-2">
          {MEASURES.map((m) => (
            <li key={m.name} className="rounded-lg border border-border p-3">
              <p className="text-sm font-medium">{m.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{m.desc}</p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Scenarios to Try</h2>
        <ul className="mt-4 grid max-w-4xl gap-3 sm:grid-cols-2">
          {SCENARIOS.map((s) => (
            <li key={s.name} className="rounded-lg border border-border p-3">
              <p className="text-sm font-medium">{s.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{s.desc}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 max-w-3xl text-xs text-muted-foreground">
          Your scenarios are the simulator&apos;s projections, not the
          UN&apos;s.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold">How It Works</h2>
        <div className="mt-4 max-w-3xl space-y-4 text-muted-foreground">
          <p>
            The simulator uses the cohort-component method, the standard
            method behind official population projections. Each year, everyone
            gets a year older; deaths are taken away at each age, from the
            country&apos;s own death rates; births are added from how many
            children women have at each age, split into boys and girls; and
            migrants are added at the ages people usually move.
          </p>
          <p>
            Death rates follow the UN&apos;s life expectancy for each country
            and year by blending the country&apos;s own death rates toward the
            lowest in the world. The replacement level is worked out from the
            same death rates, so it&apos;s higher where more children die
            young. The simulator is fitted to the UN&apos;s projection by age
            group, so that, left on the UN&apos;s assumptions, it lands exactly
            on the UN&apos;s numbers.
          </p>
          <p>
            Accuracy is checked by automated tests against the UN&apos;s own
            what-if projections (zero migration, constant fertility, constant
            mortality, instant replacement and momentum): the world total in
            2100 is within 2% of the UN in each, and so are most countries. A few,
            such as Afghanistan and Ukraine, are off by 5% to 9% when fertility
            is held constant.
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Features</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-2 text-sm text-muted-foreground sm:grid-cols-2">
          <li>World map of 237 countries and areas, flat or as a globe</li>
          <li>Six measures, from growth to workers per retiree</li>
          <li>Timeline from 1950 to 2100, with play</li>
          <li>The UN&apos;s projection and its 95% range for every country</li>
          <li>Population pyramids by sex and age</li>
          <li>The world, 6 regions, 21 subregions and every country</li>
          <li>What-if switches for fertility, life expectancy and migration</li>
          <li>One-click population momentum demo</li>
          <li>Later motherhood, boys-to-girls ratio, pandemics and baby booms</li>
          <li>Different settings for different countries and regions at once</li>
          <li>Religion tab from Pew Research Center, 2020 to 2070</li>
          <li>Race and ethnicity tab: census groups, diversity and people born abroad</li>
          <li>Estimates and official projections by group for the US, Canada and New Zealand, with scenarios and age pyramids</li>
          <li>Moving bubble chart of diversity and people born abroad, 1990 to 2013</li>
          <li>Runs in your browser, no sign-up</li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">What the Simulator Leaves Out</h2>
        <ul className="mt-4 max-w-3xl list-disc space-y-2 pl-5 text-sm text-muted-foreground">
          <li>
            Why fertility changes. Income, education, cities, contraception,
            housing costs and policy all matter; the simulator lets you set
            the result, not the causes.
          </li>
          <li>
            Where migrants come from. Migration is each country&apos;s net
            total, so closing one country&apos;s borders doesn&apos;t send
            people anywhere else.
          </li>
          <li>
            Race and ethnicity projections for most countries. Only a few
            countries publish official ones, so the tab shows past censuses
            elsewhere and doesn&apos;t invent forecasts.
          </li>
          <li>
            Disputed borders. The map uses Natural Earth&apos;s borders, which
            are approximate and don&apos;t imply any position on disputed
            territory.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Sources</h2>
        <ul className="mt-3 max-w-3xl space-y-1.5 text-sm">
          {POPULATION_SOURCES.map((s) => (
            <li key={s.url}>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground underline underline-offset-2 hover:text-foreground"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3 max-w-3xl text-xs text-muted-foreground">
          Pew Research Center bears no responsibility for the analyses or
          interpretations of the data presented here. Values derived from
          Ethnic Power Relations are shared under the same CC BY-NC-SA 4.0
          license. None of the organizations listed endorses this simulator.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Frequently Asked Questions</h2>
        <div className="mt-4 space-y-3">
          {POPULATION_FAQS.map((faq) => (
            <details
              key={faq.q}
              className="group rounded-lg border border-border px-4 py-3"
            >
              <summary className="cursor-pointer font-medium">{faq.q}</summary>
              <p className="mt-2 text-sm text-muted-foreground">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
