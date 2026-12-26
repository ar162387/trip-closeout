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

1. Lists returned cars with the deposit at stake and the time left to use it.
2. The operator looks at the car and says if there is damage. For each mark, the app shows the pickup photo so they can see if it is new.
3. They enter the mileage and fuel, or let Claude read them from the dashboard photo.
4. The app works out the charges from the rental agreement's rules.
5. It writes an itemized message for the renter, with photo proof beside it.

A clean return needs three inputs and no AI.

**Optional:** Claude can take a second look at the photos in case the operator missed something.

## Why AI is not first

My first version started with the AI checking photos for damage. Then I asked myself whether an owner would want that. Someone standing next to the car sees more than two photos can show, so making them wait for an AI was extra work. I moved the owner's own check to the front and made the AI an optional helper. What people really need help with is memory, proof, sums and the deadline.

## Run it

You need Node.js 22 or newer. No API key or account is needed.

```bash
npm install
npm run dev
```

Open http://localhost:3000. This uses **saved results**, which are real answers Claude gave for the sample photos.

### Connect AI (optional)

Nothing connects until you choose it. Click **Connect AI** at the top of the app and pick one:

| Choice | What you need | Who pays |
| --- | --- | --- |
| My Claude plan | [Claude Code](https://code.claude.com/docs) installed on this computer and signed in to your own account | Counts toward your plan's normal limits |
| My API key | Your own Claude API key | Billed to your API account |

You can then run the AI live and use your own return photos. **Disconnect** takes you back to saved results.

- The app never sees your Claude sign-in. It asks the Claude Code program on your computer to do the check.
- An API key stays in the browser tab until you close it or disconnect. The server passes it to Claude and does not save or log it.
- The Claude plan choice only works with `npm run dev` on your own computer, so a hosted copy cannot spend someone's plan.

## Try these trips

| Trip | What it shows |
| --- | --- |
| Jordan, T-1042 | A new scratch on the rear bumper, an old scuff on the front that must not be charged, extra miles and 9 hours left |
| Sam, T-1045 | A clean return: choose "No damage", enter 31870 miles and a full tank, done |
| Alex, T-1031 | A 10-day trip where the hold has already expired, so charges need a payment link |

## How it works

- **People decide, code counts, AI helps.** Claude only reports what it sees. It never returns a price. All money and deadline rules are in [`src/lib/closeout.ts`](src/lib/closeout.ts) and have tests.
- **The message is a template, not AI.** The amounts in it always match the approved charges.
- **Claude's answers are checked** against a fixed format before the app uses them ([`src/lib/analysis.ts`](src/lib/analysis.ts)).
- **No double charging.** If the AI finds something the operator already wrote down, they mark it "Already on my list".
- **Everything works without AI.** If it fails, the operator carries on by hand.

```bash
npm test          # charge, deposit, message and saved-result tests
npm run photos    # rebuild the sample photos
npm run record    # rerun the live check and save new results (uses your Claude plan)
```

## Assumptions

- The operator already takes pickup and return photos, as Turo asks for on every trip. A real version would use the ones already stored with the booking.
- They have a signed agreement with a mileage limit, fuel rule and late fee.
- The operator gets the repair cost from their own estimate.
- This helps most with around 10 cars or more. With one or two, you may remember every mark. I have not confirmed this with operators.
- I could not see inside 1Now. Its public pages describe trip photos and deposit holds, but I found no photo comparison or guided closeout there.

## What I cut

- **Login, database and real 1Now or Turo connections.** Reviews are saved in your browser.
- **Real payments.** No card is charged and no message is sent.
- **Repair cost estimates.** A wrong guess here would cost someone money.

## Limits

- The sample photos are easy. The damage is drawn on, and the "return" photos are the pickup photos with a different crop and brightness. Real photos will differ much more, so accuracy on them is untested.
- The dashboards are drawings, not photos of real ones.
- I ran the live check on my Claude plan. I tested the API key choice with a stand-in server and a wrong key, but not with a real paid key.
- Two angles are not enough for a real inspection. A real version needs all sides, the wheels and the interior.

## Next

Watch a few operators close out real returns and see where they lose time or money. Then test the AI on their real photos, counting missed damage and false alarms, before trusting it.

## Photo credits

The two Toyota Camry photos are by VistaSunset on Wikimedia Commons, released under CC0: [front](https://commons.wikimedia.org/w/index.php?curid=120430108) and [rear](https://commons.wikimedia.org/w/index.php?curid=120430206). All renters and trips are made up.
