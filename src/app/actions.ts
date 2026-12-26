"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { photoExists } from "@/lib/photos";
import { reviewSchema, type Review } from "@/lib/review";
import * as store from "@/lib/store";

export type Problem = { error: string };
const whole = (max: number) => z.number().int().min(0).max(max);
const id = z.number().int().positive();
const photo = z.string().refine(photoExists, "Add all three photos.");

const carSchema = z.object({
  name: z.string().trim().min(1, "Enter the car's name.").max(60),
  plate: z.string().trim().min(1, "Enter the plate.").max(15),
  odometer: whole(9_999_999),
  fuelEighths: whole(8),
  pricing: z.object({
    dailyCents: whole(10_000_000), milesPerDay: whole(10_000), extraMileCents: whole(100_000), fuelEighthCents: whole(1_000_000),
    lateGraceMinutes: whole(1440), lateHourCents: whole(1_000_000), holdCents: whole(100_000_000),
  }),
  photos: z.object({ front: photo, rear: photo, dash: photo }),
});
const tripSchema = z
  .object({ renter: z.string().trim().min(1, "Enter the renter's name.").max(60), startedAt: z.iso.datetime(), dueAt: z.iso.datetime(), odometer: whole(9_999_999), fuelEighths: whole(8) })
  .refine((t) => Date.parse(t.dueAt) > Date.parse(t.startedAt), "The return time must be after the start.");

const problem = (error: z.ZodError): Problem => ({ error: error.issues[0]?.message ?? "Check the form and try again." });

export async function saveCar(carId: number | null, input: store.CarInput): Promise<Problem> {
  const car = carSchema.safeParse(input);
  if (!car.success) return problem(car.error);
  if (carId !== null && !store.getCar(carId)) return { error: "Car not found." };
  const saved = store.saveCar(carId, car.data);
  revalidatePath("/", "layout");
  redirect(`/cars/${saved}`);
}

export async function startTrip(carId: number, input: store.TripInput): Promise<Problem | undefined> {
  const trip = tripSchema.safeParse(input);
  if (!trip.success) return problem(trip.error);
  const car = store.getCar(id.parse(carId));
  if (!car) return { error: "Car not found." };
  if (store.tripsForCar(carId).some((t) => !t.closedAt)) return { error: "This car is already on a trip." };
  if (trip.data.odometer < car.odometer) return { error: `Mileage cannot be lower than the last return (${car.odometer.toLocaleString("en-US")}).` };
  store.startTrip(carId, trip.data);
  revalidatePath("/", "layout");
}

export async function saveReview(tripId: number, review: Review): Promise<void> {
  store.saveReview(id.parse(tripId), reviewSchema.parse(review));
}

export async function closeTrip(tripId: number, review: Review): Promise<Problem | undefined> {
  const parsed = reviewSchema.safeParse(review);
  if (!parsed.success) return problem(parsed.error);
  store.saveReview(id.parse(tripId), parsed.data);
  const error = store.closeTrip(tripId);
  if (error) return { error };
  revalidatePath("/", "layout");
}
