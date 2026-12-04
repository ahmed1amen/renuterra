# CRM app

The CRM app (`src/app/crm/`, `/crm`) rebuilds the commercial side of the current Renuterra CRM on the new platform: leads, opportunities, quotes, contracts, customers, customer service cases, sales reports and the price engine. Invoicing is out of scope; it becomes its own app. The existing operations system is not used: customers, service points and the service catalogue are the same records Field Service works with.

The rules below come from the current CRM's code (read, not copied). Where its behaviour was inconsistent or tied to the old operations system, the prototype picks one clean rule; those choices are marked **Decision** and listed again at the end as open questions.

Names follow [glossary.md](./glossary.md). Mock data lives in `src/mocks/data/`, rules in `src/features/crm/`.

## 1. How the pieces connect

```
Lead ──convert──▶ Opportunity ──▶ Quote(s) ──convert──▶ Contract ──lines──▶ Field Service service lines
                       ▲              │                     │
                       └── stage is derived from its quotes and contracts
Customer ◀── one record shared with Field Service (service points, contacts, billing entities)
Case ──▶ Customer (and optionally a service point)
Price engine ──▶ suggested collection and disposal fees for a quote line
```

- An opportunity belongs to a customer, or to a prospect account name until a customer exists.
- A quote line is one **service item** at one **service point**, with a collection fee and a disposal fee, a frequency and a quantity. It points at the service item by id, never by name.
- A contract copies its quote's lines. Its lines are what Field Service schedules (service lines) once the contract is active.

## 2. Leads

- **Fields**, in the form's five tabs:
  - **Contact:** topic, first and last name, job title, email, business phone, mobile, WhatsApp, preferred contact (`phone`, `email`, `whatsapp`).
  - **Company and site:** company, industry, website, trade licence, emirate, area, address, map pin (click the map, as for a service point), number of sites, on-site contact and phone.
  - **Service needs:** waste streams, required compliance, interest, collection frequency, estimated volume (in their words), expected start date.
  - **Qualification:** source, owner, rating, budget, urgency, company size, estimated value, score, notes.
  - **Follow-up:** next action and date, expected close date, contract length in months, payment terms.
- **Checks:**
  - Mobile, WhatsApp and on-site phones must be UAE numbers when filled in.
  - Hazardous waste needs at least one compliance requirement: `municipality-approval`, `environmental-authority`, `special-handling-certificate`.
  - The next action can't be after the expected close date.
  - A map pin needs both coordinates (`leadIssues`).
- **Status:** `new`, `contacted`, `qualified`, `proposal-sent`, `negotiation`, `nurture`, `unqualified`, `lost`, `junk`. Default `new`.
- **Source:** `website`, `referral`, `cold-call`, `event`, `campaign`, `public-relations`, `advertisement`, `linkedin`, `lead-generator`, `other`. Default `website`.
- **Rating:** `hot`, `warm`, `cold`. Default `warm`.
- **Score** (`leadScore`), used when no score is entered:
  - budget: high +30, medium +15, low +5;
  - urgency: high +30, medium +15, low +5;
  - company size: `1-10` +5, `10-50` +10, `50-200` +15, `200+` +20, `1000+` +20;
  - phone and email both present: +10.
  - **Decision:** `1000+` scores like `200+` (the old code scored it 0, a bug).
- **Duplicates:** a new lead with the same email or phone as an existing lead is refused.
- **Interactions:**
  - Types are `note`, `call`, `email`, `meeting`, `site-visit`, `next-action`.
  - Each has a summary (required), details, and an optional next action with a date.
  - The newest next action is shown on the lead.
- **Convert to opportunity:**
  - Refused if the lead is already converted.
  - Creates an opportunity named `<company> - <interest>`, at stage `qualified`, probability 30, with the lead's owner and rating.
  - It takes the lead's expected close date and next action when they are still ahead, else a close date in 90 days and no next action.
  - The lead's requirements (frequency, volume, sites, start, address, on-site contact, compliance, contract length, payment terms, trade licence) become a note on the opportunity (`leadRequirements`), as the current CRM does.
  - **One step, no double entry** (`convertLead`, `src/features/crm/lead-to-customer.ts`):
    - **Existing customer:** when a customer with the same name already exists (ignoring case), the deal links to it and nothing is duplicated.
    - **New customer:** otherwise the customer is created from the lead: name, industry, segment, emirate, address, phones, email, website, trade licence and payment terms, with the lead owner as account manager. It starts as Bronze with the New customer flag.
    - **Contacts:** the lead person is the primary contact; the on-site contact is added with the operations role.
    - **First site:** the first service point, "Customer - Area", is created from the lead's address and map pin, only when the pin is valid; otherwise the site is added from the customer page.
    - **Field Service:** these are the shared records, so Field Service sees the customer and site at once. Nothing is scheduled until a contract is signed.
  - **New quote** from a deal that came from a lead starts with one line per waste stream the lead asked for: the lead's site, its frequency, and the item most often contracted for that stream (`suggestedItemFor`). The salesperson picks the exact item and the prices.
  - **Older prospect deals** (no customer yet): the quote builder offers "Create customer from this deal", which does the same from the deal's lead (`createCustomerForOpportunity`).
  - The lead becomes `qualified` with `convertedOpportunityId` set, and stays in the list marked Converted.

## 3. Opportunities

- **Stages, in order:** `new`, `qualified`, `quoting`, `negotiation`, `won`, `lost`.
- **Default probability by stage:** new 10, qualified 30, quoting 50, negotiation 70, won 100, lost 0. Changing stage sets the stage's probability unless the current one is higher.
- **The stage is derived** (`deriveStage`), not picked:
  - `lost` stays lost;
  - a linked contract that is signed or active makes it `won`, and won is sticky;
  - if every quote is rejected, it is `lost`;
  - 2 or more live quotes (not rejected or cancelled) make it `negotiation`;
  - exactly 1 makes it `quoting`;
  - no quotes make it `qualified` (or `new` if never qualified).
  - The only manual move is **Mark lost**, which needs a reason.
- **Revenue type:** `mrr` (monthly recurring), `yearly-subscription`, `ser` (single event, lump sum), `one-time`. An opportunity's value is the annual contract value, so for MRR the monthly figure is value / 12.
- **Opportunity type:** `new-business`, `additional-business`, `renewal`.
- **Rating:** hot, warm or cold. **Urgency:** low, medium or high.
- **Next action:**
  - Types are `call`, `email`, `meeting`, `site-visit`, `follow-up-email`, `demo`, each with a due date.
  - **Mark done** records the outcome and asks for the next action.
  - Not allowed on won or lost deals.
- **Deal value:** the amount of the opportunity's best quote (approved > converted > sent > draft, then newest), else its own value.
- **Weighted value** = value × probability / 100.
- **Locks:** value is locked while the deal has quotes; value, probability and close date are locked once won or lost.
- **Notes** are append-only, stamped with time and author.
- **Flags:**
  - `stale`: no update for 30 days (red at 60).
  - `closing-soon`: expected close within 30 days (red at 7, amber at 14).
  - `next-action-overdue`: next action date has passed.
  - `close-date-passed`: expected close date has passed.

## 4. Quotes

- **Number:** `SQ-000123`, the next in sequence. **Decision:** sequential, not the old timestamp digits.
- **Status:** `draft`, `sent`, `approved`, `rejected`, `converted`, `cancelled`.
  - **Decision:** the old `Accepted` status meant the same as approved and is dropped.
  - Converting to a contract needs `approved` and sets `converted`.
  - Cancel is the non-admin delete.
- **Header:**
  - opportunity, customer, contact (attention);
  - issuing company (`RWC`, `GGH`, `GGM`);
  - salesperson, valid until (required);
  - payment terms: `Immediate`, `7 Days`, `15 Days`, `30 Days` (default), `45 Days`, `60 Days`, `90 Days`;
  - revenue type, and a yearly fee for `yearly-subscription` and `ser` (must be above 0 for those).
- **Line:**
  - service point and service item;
  - collection fee + billing unit, and disposal fee + billing unit;
  - frequency `daily`, `weekly` (on chosen days), `monthly` (visits per month) or `on-call`;
  - arrival window (`AM`, `PM`, `night`, `AT`), quantity per visit, MOQ;
  - rebate per ton (recyclables), rental per month, container ownership (`renuterra`, `customer`, `supplier`, `none`).
- **Billing units:**
  - `unit` (per count unit: lift, bag, box, drum), `trip`, `kg`, `ton`, `litre`, `month`.
  - The service item's count unit is what operations count; the billing unit is what the customer pays per.
- **Validation:** at least one line; every line needs a service point with a valid UAE map pin (`checkSiteLocation`).
- **Monthly estimate per line** (`lineMonthly`):
  - visits per month: daily 30, weekly = days × 52 / 12, monthly = the visits entered, on-call 0;
  - collection quantity = visits × quantity, in the collection unit (kg and ton converted with the item's estimated kg per unit);
  - disposal quantity is the same, in the disposal unit;
  - each fee is charged on at least the MOQ when the fee is above 0;
  - rental is added.
  - **Decision:** MOQ applies everywhere (the old builder ignored it per line but not in the total).
- **Total by revenue type** (`quoteValue`):
  - `mrr` = monthly × 12;
  - `yearly-subscription` = yearly fee + monthly × 12;
  - `ser` = yearly fee;
  - `one-time` = monthly × 1.
- **Price engine shortcut:** each line can open the price engine prefilled with its item, site and frequency, and take its suggested fees back.

## 5. Contracts

- **Number:** `SC-000123`. A new version is `<base>-v2`; a renewal is `<base>-R1`, `-R2`.
- **Status:** `draft`, `signed`, `active`, `expired`, `terminated`, `superseded`, `cancelled`.
  - "In force" means signed or active.
  - Signed or active makes its opportunity won.
- **Created from an approved quote, nothing typed again** (`convertQuoteToContract`, `contractFromQuote`):
  - The lines copy over, along with prices, payment terms, revenue type, yearly fee, owner and issuing company. The value is the quote total, and the status is draft.
  - The quote's notes (scope, exclusions) are kept on the contract.
  - **The term comes from the lead** when the deal came from one (`contractTermsFor`): its expected start date (if still ahead) and contract length. Otherwise it starts today for 12 months. The convert dialog shows it prefilled and lets you adjust it.
  - **Yearly subscriptions:** each line gets yearly caps from its planned quantities (a year of collections, and of disposal when it is charged).
  - **Editing a draft:** a draft's term, payment terms and notes can be changed (Edit terms) until it is signed. Prices change through a new quote, or a new version once active.
  - **Signing or activating** wins the deal and puts the lines into Field Service as service lines (section 6).
- **Lifecycle** (`contractStatusOn`, run against the mock "now"):
  - signed or active with the end date passed becomes `expired`;
  - expired for more than 30 days with no renewal becomes `terminated`.
- **Active contracts:** prices are locked. Changing them means **New version**: the original becomes `superseded`, and the new draft copies every line including rebate, rental and caps.
  - **Decision:** the old clone dropped rebate, rental and caps; this was a bug.
- **Renew:**
  - Allowed from active or expired, within 30 days of the end date or after it, and only one draft renewal at a time.
  - The renewal starts the day after the end, keeps the same duration and copies the lines.
  - When the renewal becomes active, the original becomes expired.
- **No renewal:** a flag with a reason (max 500 characters). It removes the contract from renewal reminders and does not block renewing.
- **Terminate:**
  - Allowed from signed, active or expired.
  - Stamps the date and deactivates the lines.
  - Operations is told to stop service (a toast in the prototype).
- **Renewal reminders** (`renewalReminders`), per account manager:
  - **expiring:** in force and ending within 30 days, not renewed;
  - **ended:** expired or terminated in the last 365 days, not renewed;
  - contracts flagged no-renewal, and passive customers, are excluded.
- **Line caps:** yearly subscriptions can cap collection and disposal quantities per year (tracking only).

## 6. Customers

- **One record with Field Service:** the platform is one ecosystem. Customers and service points live in one shared store (`src/features/customers`) that both apps read: a site added or edited in the CRM is the same site in Field Service, and Field Service's New customer opens the CRM form.
- **Contracts to service lines** (`planServiceLines`): each contract line is one service line on its site, keyed by service point × service item.
  - Signing or activating a contract updates the matching service line (quantity, frequency, days, window) or adds one, and puts it in service.
  - Terminating, superseding (new version) or replacing it by a renewal stops it. A renewal hands its lines over without a gap.
  - Field Service only schedules lines in service.
- **Number:** `REN-CUST-000123`.
- **Status:**
  - `active` or `passive`. Passive is set by hand ("Mark passive", managers), with a reason, and reversible.
  - Passive customers are left out of renewal reminders and revenue.
  - **Decision:** a customer with linked records is never deleted, only made passive.
- **Account fields:** tier (platinum, gold, silver, bronze), segment, KAM, credit controller, payment terms, credit limit (AED), TRN, trade licence.
- **Segments:** Commercial, Industrial, Hospitality, Healthcare, Retail, Education, Government, Enterprise, SME, Residential, Real Estate, Oil & Gas.
- **Service points:**
  - Number `REN-SP-000123`.
  - Name must read `Customer name - Location`; both parts must be at least 2 characters (`checkServicePointName`).
  - A map pin is required and must be inside the UAE and not the default Dubai pin (`checkSiteLocation`; codes `missing`, `zero`, `swapped`, `default-point`, `outside-uae`).
- **Contacts:**
  - Roles: decision maker, operations, finance, billing, sales, technical.
  - One primary contact per customer; setting one clears the others.
  - Phones are UAE numbers (`normaliseUaePhone`).
- **Billing entities:**
  - An alternative legal name, TRN and address used to invoice a service point; one default per customer.
  - The invoice identity is the service point's own billing entity, else the customer's default entity, else the customer itself.
- **Detail page tabs:** Overview, Service points, Contacts, Billing entities, Opportunities, Quotes, Contracts, Cases. `?tab=` opens one.
- **Add service point:** click the map to drop the pin (the customer's other sites show for context), or type coordinates.
- **Service points page** (`/crm/service-points`): every site in the system on one map, with insight tiles (in service, no active service, needs a pin, visits this week, failed visits), a filtered list, and a hover card per site showing its details, its services, its orders (Field Service appointments) and a summary (contracted monthly value, contracts in force, open cases).

## 7. Customer service cases

- **Number:** `CASE-20260904-0001`, the next in sequence for the day. **Decision:** the old random suffix could collide.
- **Type:** `service-request` (default), `complaint`, `sales-inquiry`, `billing-issue`, `other`.
- **Status:** `open`, `in-progress`, `waiting-on-customer`, `resolved`, `closed`. Any move is allowed.
  - Moving to resolved asks for resolution notes; reopening clears the resolved date.
- **Priority:** `low`, `normal` (default), `high`, `urgent`.
- **Origin:** `phone`, `email`, `portal`, `in-person`.
- **Linked to:** a customer, optionally a service point, a caller phone, and an assignee. Assigning someone notifies them (a toast in the prototype).
- **Comments:** each is an internal note or a customer reply.
- **Response target** (`caseDueAt`): urgent 4 h, high 1 day, normal 3 days, low 5 days from creation. An unresolved case past it is **overdue**.
  - **Decision:** this is new; the old SLA measured phone wait time, which belongs to the calls module.
- **Counts:** "active" is open + in progress + waiting on customer. **Decision:** the old dashboard left waiting-on-customer out of active.

## 8. Reports

None of these need invoices.

- **Sales dashboard** (`/crm`): period filter (this month, this quarter, this year, all time) and owner filter.
  - **Tiles:** leads, open pipeline, weighted forecast, won revenue (with win rate), new MRR won, SER won, quotes, conversion rate (won / leads), average deal size.
  - **Sections:** pipeline funnel by stage, value by stage, expected revenue by close month (next 6 months, open deals only), target vs actual, closing soon, stale deals, lead sources, top achievers.
  - Close date for period filters: won deals by their won date, lost by last update, open by created date.
- **Targets:**
  - One row per salesperson per year: monthly MRR target and monthly SER target.
  - Yearly target = (MRR + SER) × 12. **Decision:** the old pages disagreed between this and MRR × 12 + SER.
  - Target vs actual compares this month's new MRR (won MRR deals, value / 12) and SER won with the monthly targets.
- **Pipeline tracker** (its own page, `/crm/pipeline-tracker`):
  - One card per salesperson: leads, deals, quotes, active contracts, won value, open pipeline, win rate (green ≥ 60%, amber ≥ 30%), average deal, MRR and SER progress against target.
  - Expanded: stage funnel and monthly won trend for the year.
- **Account managers (KAM):**
  - Per KAM: customers, active contracts, contracted monthly value, open pipeline, renewals due in 90 days, open cases.
  - **Decision:** tonnage and diversion move to Field Service reports, and revenue to Invoicing.

## 9. Price engine

The old engine had three tabs (compactor, skip, hook) keyed by free-text items. Here it starts from a **service item**. The item's **container type** explains the cost, and its **handling method** picks the formula. Code: `src/features/crm/price-engine.ts`; rate book: `src/mocks/data/rate-book.json`.

- **Vehicle cost per hour:**
  - The inputs are capex / life, maintenance, fuel (litres per km × km per hour × diesel price) and others, spread over working days × 16 h.
  - Defaults come from the old rate book (compactor 750k over 8 years, skip loader 480k over 7, hook loader 550k over 7). Tanker and box truck are added.
- **Container cost:**
  - Per container type: purchase price and life. Depreciation = price × 1.2 / life months.
  - Consumables (bags, sharps boxes, drums) are charged per unit.
  - Bins also carry crew cost and liners per lift.
- **Formula by handling method:**

  | Method | Priced per | Crew | Truck | Container |
  | --- | --- | --- | --- | --- |
  | `empty-on-site` (bins) | lift | crew per lift × lifts | hourly ÷ zone CBM per hour × lifts × bin CBM | depreciation × bins, if Renuterra's |
  | `exchange` (skip, RORO, static compactor) | trip | zone crew rate × trips | km × 1.6 × hourly ÷ 25 km/h × trips | depreciation × containers, if Renuterra's |
  | `pump-out` (tank) | litre | zone crew rate × trips | as exchange | none |
  | `packaged` (bags, boxes, drums) | unit | zone crew rate per visit | per visit | consumable per unit |
  | `destruction` | kg | zone crew rate per visit | per visit | none |
  | `logistics` (deliver, remove, check) | move | zone crew rate × moves | as exchange | none |

- **Others:** 10 AED per trip or visit.
- **Disposal** (new; the old engine had no gate fee):
  - estimated kg (units × est. kg per unit) × gate fee per ton for the item's stream;
  - quoted as the line's disposal fee per ton.
- **Price:**
  - cost × (1 + markup), markup 35%;
  - collection fee per basis unit and disposal fee per ton are shown separately, plus the monthly total.
- **Margin at the intended price** = profit / revenue, where the intended price is the collection fee and profit is measured against collection cost (disposal is billed per ton on its own):
  - **healthy** ≥ 25% (green);
  - **watch** ≥ 10% (amber);
  - **too low** below 10% (red).
- **Zones:** areas map to price zones A to D. Unknown areas price as zone C.
- **Rate book tab:** global assumptions, vehicle costs, container costs, zone rates and area mapping, editable for the session. "Publish" is a toast.

## 10. Open questions for the business

1. Quote numbers become sequential `SQ-000123`. Is that acceptable for documents already sent?
2. Is the `Accepted` quote status needed separately from `Approved`?
3. Yearly target = (MRR + SER) × 12: is the SER target monthly or yearly?
4. Decided: converting a lead creates the customer, contacts and first site (section 2), so nothing is entered twice. Leads that convert but never buy remain customers flagged New customer; make them passive if the deal is lost.
5. Case response targets (urgent 4 h, high 1 day, normal 3 days, low 5 days): confirm or replace.
6. Gate fees per stream in the price engine are placeholders: confirm the real ones.
