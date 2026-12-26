# Trip Closeout

Helps a car rental operator settle a returned car while they can still use the renter's deposit.

## The problem

Operators can lose money after the car comes back. On a direct booking there is no Turo claims process behind them, so after every return they have to:

- know whether a mark is new or was there at pickup, which is hard to remember across 10 or 20 cars
- work out extra miles, missing fuel and late fees
- show the renter proof
- do all of it before the deposit hold ends

The deadline is easy to miss. 1Now's own guide says [Stripe releases a hold by itself after 7 days](https://1now.ai/guides/car-rental-payments-and-deposits), so on a trip of a week or more the deposit can be gone before the car is back.

## What it does

1. Keeps a list of cars, each with its own prices and its latest photos.
2. When a car comes back, the operator adds three return photos: front, rear and dashboard.
3. Claude compares them with the pickup photos. It points out new damage, lists marks that were already there, reads the mileage and fuel, and warns if the photos show a different car.
4. The operator decides what to charge and can add anything the photos missed.
5. The app works out extra miles, missing fuel and late fees from that car's prices.
6. Closing the return writes an itemized message for the renter with photo proof, and says what to take from the deposit.
7. The return photos, mileage and fuel become the car's starting point, so the next renter is not blamed for old damage.

It also works without AI: the operator answers the damage question and types the mileage and fuel.

## Run it

You need Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first run creates a small database with four cars, three of them out on trips.

### Try a return

1. Click **Connect AI** at the top and choose your Claude plan or an API key.
2. Click **Check return** on a car, then **The car is back**.
3. Add the three photos from the matching folder in [`test-photos`](test-photos). They are kept apart from the app, as if they came from your phone.
4. Claude starts checking by itself after the third photo and takes about 10 to 20 seconds.

| Folder | Car | What should happen |
| --- | --- | --- |
| `1-corolla-new-scratch` | Corolla | New rear bumper scratch. The old scuff on the front bumper is not charged. 100 extra miles and missing fuel come to $51 before the repair cost. |
| `2-tucson-no-damage` | Tucson | No new damage and nothing to charge |
| `3-compass-late-door-scrape` | Compass | New door scrape, extra miles, fuel and a late fee. The deposit hold has expired, so it asks for a payment link. |
| `4-corolla-next-trip` | Corolla, after closing folder 1 and starting a new trip | Only the new hood scratch is found. The scratch from the last renter is not charged again. |
| `5-wrx-door-scratch` | WRX, after starting a trip | New rear door scratch and half a tank missing |

Trip times are set on first run, so late fees grow if you wait. To start again, stop the app and run `npm run reset`. This deletes every car, trip and uploaded photo in the app.

### Connect AI

Nothing connects until you choose it.

| Choice | What you need | Who pays |
| --- | --- | --- |
| My Claude plan | [Claude Code](https://code.claude.com/docs) installed on this computer and signed in to your own account | Counts toward your plan's normal limits |
| My API key | Your own Claude API key | Billed to your API account |

- The app never sees your Claude sign-in. It asks the Claude Code program on your computer to do the check.
- An API key stays in the browser tab until you close it or disconnect. The server passes it to Claude and does not save or log it.
- The Claude plan choice only works with `npm run dev` on your own computer, so a hosted copy cannot spend someone's plan.

## How it works

- **AI reports, people decide, code counts.** Claude only says what it sees and never returns a price. All money and deadline rules are in [`src/lib/closeout.ts`](src/lib/closeout.ts) and have tests.
- **Prices are copied into a trip when it starts**, so editing a car later does not change what a renter agreed to.
- **Closing is all or nothing.** The charges are fixed and the car's photos updated together, or neither happens ([`src/lib/store.ts`](src/lib/store.ts)).
- **The message is a template, not AI**, so its amounts always match the approved charges.
- **Claude's answers are checked** against a fixed format before the app uses them ([`src/lib/analysis.ts`](src/lib/analysis.ts)).
- **Data stays on your computer** in `data/`: one SQLite file, using the version built into Node.js, plus the photos. Photos are sent to Claude only when you ask for a check.

```bash
npm test          # charges, deposit, message, database and access tests
npm run photos    # rebuild the starting and test photos
```

## How the idea changed

My first version put AI first. Then I asked whether an owner standing next to the car needed it, and made it an optional extra. Using that version showed me the missing piece: across many cars and renters, nobody remembers which marks are old. So I gave each car a saved record that updates after every return. Claude compares against that record, and the owner still has the final say.

## How I directed Claude Code

1. **Chose the problem.** I compared this with a Turo calendar conflict tool and dropped that one, because 1Now already has calendar sync.
2. **Asked for a plan first**, in simple words, before any code.
3. **Questioned the AI.** I asked whether checking photos with AI just added work, so it became optional and the operator has the final say.
4. **Asked for a real system.** The first version felt like a demo, so I asked for a car database where each return updates the car.
5. **Rejected a shortcut.** Claude recoloured one car to look like several. I had it use real photos of four different cars.
6. **Tested it myself.** I closed a return and the new scratch was missed. Now the app won't close a return without saying whether Claude checked the photos.

## Assumptions

- The operator takes the same three photos at every return.
- They have a signed agreement with a mileage limit, fuel rule and late fee.
- The repair cost comes from their own estimate.
- This helps most with around 10 cars or more. I have not confirmed this with operators.
- I could not see inside 1Now. Its public pages describe trip photos and deposit holds, but I found no photo comparison or guided closeout there.

## What I cut

- **Taking payments and sending messages.** The app says what to charge and writes the message. The operator does both in the tools they already use.
- **Login and separate accounts.** It is for one operator on one computer.
- **1Now, Turo and Stripe connections.** The deposit deadline is counted as 7 days from pickup, not read from Stripe.
- **Repair cost estimates.** A wrong guess here would cost someone money.

## Limits

- The cars are real, but the damage and dashboards are drawn on. The return photos are the pickup photos with a slightly different crop and brightness. Real return photos will differ much more, so accuracy on them is untested.
- I ran all five test folders live on my Claude plan, and each result matched the table. That is a check that it works, not a measure of accuracy.
- I tested the API key choice with a stand-in server and a wrong key, but not with a real paid key.
- Two angles are not enough for a real inspection. A real version needs all sides, the wheels and the interior.

## Next

Watch a few operators close out real returns and see where they lose time or money. Then test the AI on their real photos, counting missed damage and false alarms, before trusting it.

## Photo credits

The cars were photographed for the US government's road safety agency, NHTSA, before testing. NHTSA's [terms](https://www.nhtsa.gov/about-nhtsa/terms-use) say information on its site may be copied and distributed. They come from its [vehicle crash test database](https://www.nhtsa.gov/research-data/databases-and-software), tests 15611 (Corolla), 15329 (Tucson), 15045 (Compass) and 15253 (WRX). I painted out the test labels, blanked the ID plates and drew the damage. NHTSA has no connection to this project. All renters, plates and trips are made up.
