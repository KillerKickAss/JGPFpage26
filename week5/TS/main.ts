const numbers: number[] = [];
for (let number = 1; number <= 20; number++) {
    numbers.push(number);
}

const values: number[] = Array.from({ length: 15 }, (_, index) => index + 1);
const total: number = values.reduce((sum, number) => sum + number, 0);

console.log(numbers);
console.log(`The sum of 1–15 is ${total}.`);
