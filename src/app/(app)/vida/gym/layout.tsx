import { GymNav } from "@/components/gym/GymNav";

export default function GymLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <GymNav />
      {children}
    </>
  );
}
