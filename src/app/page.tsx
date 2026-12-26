import { TripList } from "@/components/trip-list";

export default function Home() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Returned cars to check</h1>
      <p className="mb-6 mt-1 max-w-2xl text-muted">Compare the photos, agree the charges and finish before the deposit hold runs out.</p>
      <TripList />
    </>
  );
}
