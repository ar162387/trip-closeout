# Trip Closeout

Helps a car rental operator check a returned car, agree the charges and use the deposit hold before it expires.

## The problem

When a host takes a direct booking instead of a Turo booking, there is no Turo claims process behind them. After every return they have to:

- compare the pickup and return photos for new damage
- work out extra miles, missing fuel and late fees
- explain the charges to the renter with proof
- do all of it before the deposit hold ends

The last point is easy to miss. 1Now's own guide says [Stripe releases a hold by itself after 7 days](https://1now.ai/guides/car-rental-payments-and-deposits), so on a trip of a week or more the deposit can be gone before the car is back.

## What it does

1. Lists returned cars, with the hold that ends soonest first.
2. Claude compares the photos, points out possible new damage and reads the mileage and fuel.
3. The app works out the charges from the rental agreement's rules.
4. The operator accepts, changes or rejects each one. Nothing goes ahead without them.
5. It writes an itemized message for the renter, with photo proof beside it.

## Run it

You need Node.js 22 or newer. No API key or account is needed.

```bash
npm install
npm run dev
```

Open http://localhost:3000. This uses **saved results**, which are real answers Claude gave for the sample photos.

### Run the photo check live

You need [Claude Code](https://code.claude.com/docs) installed and signed in with your own account.

```bash
cp .env.example .env.local
npm run dev
```

You can then also use your own return photos.

## Try these trips

| Trip | What it shows |
| --- | --- |
| Jordan, T-1042 | A new scratch, an old scuff that must not be charged, extra miles and a hold with 9 hours left |
| Sam, T-1045 | A clean return, so the deposit is released |
| Alex, T-1031 | A 10-day trip where the hold has already expired, so charges need a payment link |

## How it works

- **AI looks, code counts.** Claude only reports what it sees. It never returns a price. All money and deadline rules are in [`src/lib/closeout.ts`](src/lib/closeout.ts) and have tests.
- **The message is a template, not AI.** The amounts in it always match the approved charges.
- **Claude's answers are checked** against a fixed format before the app uses them ([`src/lib/analysis.ts`](src/lib/analysis.ts)).
- **The operator can always do it by hand.** If the photo check fails or misses something, they can type in the readings and add damage.

```bash
npm test          # charge, deposit, message and saved-result tests
npm run photos    # rebuild the sample photos
npm run record    # rerun the live check and save new results (needs the live setup)
```

## Assumptions

- The operator already has pickup photos and a signed agreement with a mileage limit, fuel rule and late fee.
- The operator gets the repair cost from their own estimate.
- I could not see inside 1Now. Its public pages describe trip photos and deposit holds, but I found no photo comparison or guided closeout there.

## What I cut

- **Login, database and real 1Now or Turo connections.** Reviews are saved in your browser.
- **Real payments.** No card is charged and no message is sent.
- **Repair cost estimates.** A wrong guess here would cost someone money.
- **The Claude API.** The live check uses Claude Code on my own machine to avoid API costs. A real product should use the API with a key, and this version should not be hosted with the live check on.

## Limits

- The sample photos are easy. The damage is drawn on, and the "return" photos are the pickup photos with a different crop and brightness. Real photos will differ much more, so accuracy on them is untested.
- The dashboards are drawings, not photos of real ones.
- Two angles are not enough for a real inspection. A real version needs all sides, the wheels and the interior.

## Next

Test it on real pickup and return photos from a few operators, and count missed damage and false alarms before trusting it.

## Photo credits

The two Toyota Camry photos are by VistaSunset on Wikimedia Commons, released under CC0: [front](https://commons.wikimedia.org/w/index.php?curid=120430108) and [rear](https://commons.wikimedia.org/w/index.php?curid=120430206). All renters and trips are made up.
