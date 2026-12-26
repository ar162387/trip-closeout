import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CarForm } from "@/components/car-form";
import { getCar } from "@/lib/store";

export const instant = false;

export default async function EditCar({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const car = getCar(Number((await params).id));
  if (!car) notFound();
  return <CarForm car={car} />;
}
