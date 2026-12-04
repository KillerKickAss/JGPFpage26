interface PlanetDetails {
    name: string;
    type: string;
    moons: number;
    distanceFromSunMillionKm: number;
    hasRings: boolean;
}

class Planet implements PlanetDetails {
    constructor(
        public name: string,
        public type: string,
        public moons: number,
        public distanceFromSunMillionKm: number,
        public hasRings: boolean
    ) {}
}

const planets: Planet[] = [
    new Planet("Earth", "Terrestrial", 1, 149.6, false),
    new Planet("Mars", "Terrestrial", 2, 227.9, false)
];

function displayPlanetProperties(planet: Planet): string {
    return Object.entries(planet)
        .map(([property, value]) => `${property}: ${value}`)
        .join(" | ");
}

function rollDie(): number {
    return Math.floor(Math.random() * 6) + 1;
}

console.log(planets.map(displayPlanetProperties));
console.log(`Dice roll: ${rollDie()}`);
