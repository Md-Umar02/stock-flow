import { City, Country, State } from 'country-state-city';
import { INDIA_ISO_CODE } from '../src/modules/locations/location.constant';
import { PrismaService } from '../src/modules/prisma/prisma.service';

const normalizeName = (name: unknown): string =>
  typeof name === 'string'
    ? name.normalize('NFC').trim().replace(/\s+/gu, ' ')
    : '';

async function seedLocations(prisma: PrismaService) {
  const india = Country.getCountryByCode(INDIA_ISO_CODE);
  const countryName = normalizeName(india?.name);
  if (!countryName || countryName.length > 150) {
    throw new Error('The location dataset contains no valid India entry.');
  }

  const states = new Map<
    string,
    { name: string; cities: Map<string, string> }
  >();
  let invalid = 0;
  for (const state of State.getStatesOfCountry(INDIA_ISO_CODE)) {
    const isoCode =
      typeof state.isoCode === 'string'
        ? state.isoCode.trim().toUpperCase()
        : '';
    const name = normalizeName(state.name);
    if (
      !isoCode ||
      !/^[A-Z0-9]{1,10}$/.test(isoCode) ||
      !name ||
      name.length > 150
    ) {
      invalid++;
      continue;
    }
    const entry = states.get(isoCode) ?? {
      name,
      cities: new Map<string, string>(),
    };
    states.set(isoCode, entry);
    for (const city of City.getCitiesOfState(INDIA_ISO_CODE, state.isoCode)) {
      const cityName = normalizeName(city.name);
      if (!cityName || cityName.length > 150) {
        invalid++;
        continue;
      }
      const key = cityName.toLowerCase();
      if (!entry.cities.has(key)) entry.cities.set(key, cityName);
    }
  }
  if (!states.size)
    throw new Error('The location dataset contains no valid Indian states.');

  const counts = await prisma.$transaction(
    async (tx) => {
      const country = await tx.countries.upsert({
        where: { isoCode: INDIA_ISO_CODE },
        create: { isoCode: INDIA_ISO_CODE, name: countryName },
        update: {},
      });

      const stateRows = [...states].map(([isoCode, { name }]) => ({
        countryId: country.id,
        isoCode,
        name,
      }));
      const insertedStates = await tx.states.createMany({
        data: stateRows,
        skipDuplicates: true,
      });
      const storedStates = await tx.states.findMany({
        where: { countryId: country.id, isoCode: { in: [...states.keys()] } },
        select: { id: true, isoCode: true },
      });
      const existingCities = await tx.cities.findMany({
        where: { stateId: { in: storedStates.map(({ id }) => id) } },
        select: { stateId: true, name: true },
      });
      const existingKeys = new Set(
        existingCities.map(
          ({ stateId, name }) =>
            `${stateId}:${normalizeName(name).toLowerCase()}`,
        ),
      );
      const cities = storedStates.flatMap(({ id, isoCode }) =>
        [...(states.get(isoCode)?.cities ?? [])]
          .filter(([key]) => !existingKeys.has(`${id}:${key}`))
          .map(([, name]) => ({ stateId: id, name })),
      );
      const insertedCities = await tx.cities.createMany({
        data: cities,
        skipDuplicates: true,
      });
      return {
        states: storedStates.length,
        cities: [...states.values()].reduce(
          (total, { cities }) => total + cities.size,
          0,
        ),
        addedStates: insertedStates.count,
        addedCities: insertedCities.count,
      };
    },
    { timeout: 60_000 },
  );

  console.log(
    `Imported India locations: 1 country, ${counts.states} states, ${counts.cities} cities.`,
  );
  console.log(
    `New rows: ${counts.addedStates} states, ${counts.addedCities} cities. Invalid entries skipped: ${invalid}.`,
  );
}

async function main() {
  const prisma = new PrismaService();
  try {
    await seedLocations(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : 'Location seed failed.',
  );
  process.exitCode = 1;
});
