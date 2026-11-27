import fs from "node:fs";
import path from "node:path";
import Flight from "@/components/v2/Flight";
import team from "@/data/team.json";

export default function Home() {
  const portraits = Object.fromEntries(
    team.people.map((person) => [
      person.id,
      fs.existsSync(path.join(process.cwd(), "public", person.image))
        ? person.image
        : team.placeholder,
    ]),
  );
  return <Flight portraits={portraits} />;
}
