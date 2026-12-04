const outputArea = document.getElementById("lessonOutput");
document.getElementById("writeOutput").addEventListener("click", () => {
    outputArea.value = "Hello! This message was written by an external JavaScript file.";
});

function updateDate() {
    document.getElementById("dateOutput").textContent = new Intl.DateTimeFormat(
        "en-GB", { dateStyle: "full", timeStyle: "medium" }
    ).format(new Date());
}
document.getElementById("showDate").addEventListener("click", updateDate);
updateDate();

document.getElementById("showAlert").addEventListener("click", () => {
    window.alert("ALERT! OOPS! ERROR OCCURRED!");
});

const fruitItems = [
    { name: "6 apples", pricePence: 200 },
    { name: "Grapes", pricePence: 300 },
    { name: "12 oranges", pricePence: 300 }
];
const joeItems = [
    { name: "Milk", pricePence: 90 }, { name: "Bread", pricePence: 85 },
    { name: "Cold meat", pricePence: 175 }, { name: "Eggs", pricePence: 110 },
    { name: "Cake", pricePence: 150 }, { name: "Carrots", pricePence: 70 },
    { name: "Potatoes", pricePence: 150 }, { name: "Cheese", pricePence: 260 },
    { name: "Fish", pricePence: 325 }, { name: "Bacon", pricePence: 160 }
];
function discountedTotal(items, discountRate) {
    const subtotal = items.reduce((sum, item) => sum + item.pricePence, 0);
    return Math.round(subtotal * (1 - discountRate));
}
function formatPounds(pence) {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}
document.querySelector('[data-discount="fruit"]').addEventListener("click", () => {
    document.getElementById("fruitTotal").textContent = `Final price: ${formatPounds(discountedTotal(fruitItems, 0.25))}`;
});
document.querySelector('[data-discount="joe"]').addEventListener("click", () => {
    document.getElementById("joeTotal").textContent = `Final price: ${formatPounds(discountedTotal(joeItems, 0.40))}`;
});

const featuredPlanet = {
    name: "Earth",
    type: "Terrestrial",
    moons: 1,
    distanceFromSunMillionKm: 149.6,
    hasRings: false
};
class Planet {
    constructor(name, type, moons, distanceFromSunMillionKm, hasRings) {
        this.name = name;
        this.type = type;
        this.moons = moons;
        this.distanceFromSunMillionKm = distanceFromSunMillionKm;
        this.hasRings = hasRings;
    }
    summary() {
        return `${this.name}: ${this.type}, ${this.moons} moon(s), ${this.distanceFromSunMillionKm} million km from the Sun, rings: ${this.hasRings ? "yes" : "no"}.`;
    }
}
const planets = [
    new Planet(featuredPlanet.name, featuredPlanet.type, featuredPlanet.moons, featuredPlanet.distanceFromSunMillionKm, featuredPlanet.hasRings),
    new Planet("Mars", "Terrestrial", 2, 227.9, false)
];
document.getElementById("showPlanets").addEventListener("click", () => {
    const list = document.getElementById("planetOutput");
    list.replaceChildren();
    Object.entries(featuredPlanet).forEach(([key, value]) => {
        const item = document.createElement("li");
        item.textContent = `${key}: ${value}`;
        list.append(item);
    });
    planets.forEach((planet) => {
        const item = document.createElement("li");
        item.textContent = planet.summary();
        list.append(item);
    });
});

document.getElementById("rollDice").addEventListener("click", () => {
    document.getElementById("diceResult").textContent = String(Math.floor(Math.random() * 6) + 1);
});
