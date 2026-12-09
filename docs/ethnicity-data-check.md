# Race and ethnicity tab: data and license check

Checked 2026-12-09 for the World Population Simulator's next tab. Raw downloads are in
`src/app/simulators/world-population/_sim/raw-data/ethnicity/` (gitignored).
Preview map: private artifact "Race and ethnicity data: coverage check".

## Bottom line

Every one of the 237 countries in the simulator has at least one source, except 4 tiny territories
(Jersey, Guernsey, Saint Martin, Saint Barthélemy).

| Best source for the country | Countries | Share of world population |
|---|---:|---:|
| Census, 2010 or later | 81 | 43% |
| Census, before 2010 | 17 | 4% |
| Research estimate only | 89 | 52% |
| Proxy only (foreign-born or citizenship) | 46 | 1% |
| No data | 4 | 0% |

The "research estimate only" group holds half the world's people because it includes India, Pakistan,
Nigeria, Japan, Egypt, DR Congo, Iran, Türkiye, Germany and France. None of these publish an ethnic
or race count that the UN collects. Several can be partly filled from national sources (see "Gaps").

## Sources checked

| Source | Countries | What it gives | License | Use? |
|---|---:|---|---|---|
| UN Demographic Yearbook, "Population by national and/or ethnic group" (UNdata) | 111 | Census counts by group in each country's own categories, often 2–6 censuses since 1995 | Free to copy and redistribute with UNdata cited | **Yes: core layer** |
| IDB Social Indicators (census shares) | 21 | Afro-descendant and Indigenous shares, Latin America and Caribbean | CC BY 4.0 | **Yes** |
| Historical Index of Ethnic Fractionalization (Drazanová) | 153 | One diversity score per country per year, 1945–2013 | CC0 on Harvard Dataverse | **Yes: fills the whole map** |
| Ethnic Power Relations 2021 (ETH Zurich) | 174 | Named groups and their population shares, 1946–2021; GeoEPR settlement maps | CC BY-NC-SA 4.0 (non-commercial, share-alike) | **Yes** (user decision 2026-12-09: the site is non-commercial; it shows only house ads linking to its own pages). Credit ETH Zurich, and release EPR-derived data in the tab under CC BY-NC-SA 4.0 too |
| UN International Migrant Stock 2024 | 232 | Foreign-born (or foreign-citizen) share, 1990–2024, and origin countries | UN, free with citation | **Yes: proxy layer**; also the base for a Migrants tab |
| US Census Bureau 2023 national projections | 1 | Race and Hispanic origin projections (to 2060 per the press release; the file layout lists 2022–2100, so check) | Public domain | **Yes** |
| Statistics Canada diversity projections | 1 | Visible-minority groups to 2041 | Statistics Canada Open Licence | **Yes** |
| Stats NZ ethnic projections (2023 base) | 1 | Ethnic groups to 2048; people can be in more than one group | CC BY 4.0 (to confirm) | **Yes** |
| GLMM (Gulf Research Center) | 6 | Citizens vs non-citizens in the Gulf states | Cite; reuse terms to confirm | **Probably**: cite figures |
| CIA World Factbook | – | Ethnic groups for every country | Public domain, but **discontinued Feb 2026** and mixed dates | Cross-check only |
| DHS surveys | – | Ethnicity in many African and Asian surveys | Registered research use, non-commercial | **Skip** |
| Afrobarometer | – | Ethnic self-identification in ~39 African countries | Free to use, copyright, citation required | **Ask Afrobarometer** before reuse |
| IPUMS International | – | Census microdata with race/ethnicity | No redistribution | **Skip** |

## Data quality notes found so far

- With EPR added, 180 countries have a "largest group's share": the newest ethnic census for 84,
  EPR 2021 for 96 (used only where EPR's groups cover 80%+ of people).
- EPR lists politically relevant groups, which can be religious or caste groups (India's list mixes
  language, caste and religion), and it treats some countries as one group (Germany: "Germans" 100%,
  ignoring immigrants). Show EPR shares as "politically relevant groups" and pair them with foreign-born share.
- Canada and Australia's UN tables are ancestry questions with multiple answers, so "largest group" is
  misleading there. Use Canada's visible-minority figures and label Australia as ancestry.

- Some UN census tables are citizenship, not ethnicity: Bahrain, Belgium, Egypt, Iran, Kuwait, Pakistan,
  Thailand, Togo, Zambia and a few small territories. These count as proxy data, not ethnic data.
- Some only ask about Indigenous or Afro-descendant identity, with everyone else in one remainder group:
  Argentina, Bangladesh, Bolivia, Chile, Colombia, Costa Rica, Poland, Venezuela.
- A few tables need cleaning before use (duplicate rows or odd values): Fiji, Tonga, Vanuatu, Monaco.
- Question changes cause jumps that are not real population change. Examples in the IDB data:
  Panama's Afro-descendant share went from 8.9% (2010) to 31.6% (2023); Chile's Indigenous share from
  4.6% (2002) to 12.4% (2017). The tab must flag these.
- Countries use different concepts: race (US, Brazil, South Africa), ethnicity or nationality (most of
  Europe and Asia), ancestry (Australia, Canada's ethnic-origin question). The tab should say which one
  each country uses and never merge them into one global "race" scale.

## Gaps and how to fill them

Largest countries with no UN ethnic table, and the best national source to check next:

| Country | Possible source | Notes |
|---|---|---|
| India | Census 2011: Scheduled Tribes, Scheduled Castes, mother tongue | India counts caste and language, not race |
| Pakistan | 2023 census: mother tongue | Language is the usual ethnic proxy there |
| Nigeria | No census since 1963 asks ethnicity | Research estimates; Afrobarometer if permitted |
| Japan, South Korea | Foreign-resident statistics | No ethnicity question |
| Germany | Destatis: "migration background / immigration history" | Not ethnicity; label it as such |
| France | INSEE: immigrants and descendants | Ethnic statistics are legally restricted |
| United Kingdom | ONS Census 2021 (UN table has only 2011) | Open Government Licence |
| Egypt, Iran, Türkiye, DR Congo, Tanzania, Sudan, Myanmar | None official and recent | Research estimates only |

## Suggested map measures for the tab

These compare across all countries, unlike the group names themselves:

1. Diversity score (HIEF to 2013, updated from census where newer)
2. Largest group's share
3. Indigenous share (where asked)
4. Afro-descendant share (the Americas)
5. Foreign-born share (every country)
6. "Where this number comes from" (census, survey, research estimate, proxy)

Clicking a country shows its own groups in its own words, with past censuses as a history chart, and
official projections only where the country publishes them (US, Canada, New Zealand).

## Decisions

1. Ethnic Power Relations: **use it** (decided 2026-12-09). If AdSense is ever switched on
   (`NEXT_PUBLIC_AD_PROVIDER=adsense`), revisit this, because the license is non-commercial.
2. Afrobarometer: ask for permission, or leave it out (open).
3. Tab name: "Race and ethnicity" (recommended, since most countries count ethnicity, not race).
