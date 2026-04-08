import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { CZECHIA_MAP } from './data/maps/czechia';

const prisma = new PrismaClient();

const questions = [
  // GEOGRAPHY
  { prompt: 'What is the capital of France?', choices: ['Berlin', 'Madrid', 'Paris', 'Rome'], correct: 2, cat: 'GEOGRAPHY', diff: 'EASY' },
  { prompt: 'Which river flows through Egypt?', choices: ['Amazon', 'Nile', 'Danube', 'Thames'], correct: 1, cat: 'GEOGRAPHY', diff: 'EASY' },
  { prompt: 'What is the largest country by area?', choices: ['China', 'USA', 'Canada', 'Russia'], correct: 3, cat: 'GEOGRAPHY', diff: 'EASY' },
  { prompt: 'Which ocean is the largest?', choices: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], correct: 3, cat: 'GEOGRAPHY', diff: 'EASY' },
  { prompt: 'What is the capital of Czech Republic?', choices: ['Brno', 'Prague', 'Ostrava', 'Plzeň'], correct: 1, cat: 'GEOGRAPHY', diff: 'EASY' },
  { prompt: 'Which mountain is the highest in the world?', choices: ['K2', 'Everest', 'Kangchenjunga', 'Lhotse'], correct: 1, cat: 'GEOGRAPHY', diff: 'EASY' },
  { prompt: 'Which country has the most natural lakes?', choices: ['Russia', 'USA', 'Brazil', 'Canada'], correct: 3, cat: 'GEOGRAPHY', diff: 'MEDIUM' },
  { prompt: 'What is the longest river in South America?', choices: ['Orinoco', 'Amazon', 'Paraná', 'São Francisco'], correct: 1, cat: 'GEOGRAPHY', diff: 'MEDIUM' },
  { prompt: 'In which country is the Sahara Desert?', choices: ['Egypt', 'Algeria', 'Libya', 'All of the above'], correct: 3, cat: 'GEOGRAPHY', diff: 'MEDIUM' },
  { prompt: 'What is the capital of Australia?', choices: ['Sydney', 'Melbourne', 'Brisbane', 'Canberra'], correct: 3, cat: 'GEOGRAPHY', diff: 'MEDIUM' },
  { prompt: 'Which European country has the most UNESCO World Heritage Sites?', choices: ['France', 'Germany', 'Spain', 'Italy'], correct: 3, cat: 'GEOGRAPHY', diff: 'HARD' },
  { prompt: 'What is the smallest country in the world?', choices: ['Monaco', 'San Marino', 'Vatican City', 'Liechtenstein'], correct: 2, cat: 'GEOGRAPHY', diff: 'MEDIUM' },

  // HISTORY
  { prompt: 'In which year did World War II end?', choices: ['1943', '1944', '1945', '1946'], correct: 2, cat: 'HISTORY', diff: 'EASY' },
  { prompt: 'Who was the first US President?', choices: ['Abraham Lincoln', 'Thomas Jefferson', 'John Adams', 'George Washington'], correct: 3, cat: 'HISTORY', diff: 'EASY' },
  { prompt: 'When did the French Revolution begin?', choices: ['1776', '1789', '1799', '1804'], correct: 1, cat: 'HISTORY', diff: 'MEDIUM' },
  { prompt: 'Which empire was known as the largest in history?', choices: ['Roman', 'Ottoman', 'Mongol', 'British'], correct: 3, cat: 'HISTORY', diff: 'MEDIUM' },
  { prompt: 'Who wrote the Communist Manifesto?', choices: ['Lenin', 'Engels & Marx', 'Stalin', 'Trotsky'], correct: 1, cat: 'HISTORY', diff: 'MEDIUM' },
  { prompt: 'In which year did the Berlin Wall fall?', choices: ['1987', '1988', '1989', '1990'], correct: 2, cat: 'HISTORY', diff: 'MEDIUM' },
  { prompt: 'Who was the first man to walk on the Moon?', choices: ['Buzz Aldrin', 'Yuri Gagarin', 'Michael Collins', 'Neil Armstrong'], correct: 3, cat: 'HISTORY', diff: 'EASY' },
  { prompt: 'Which ancient wonder was located in Alexandria?', choices: ['Colossus', 'Lighthouse', 'Temple of Artemis', 'Hanging Gardens'], correct: 1, cat: 'HISTORY', diff: 'HARD' },
  { prompt: 'When was the Czech Republic founded?', choices: ['1989', '1990', '1992', '1993'], correct: 3, cat: 'HISTORY', diff: 'MEDIUM' },
  { prompt: 'Who was the last pharaoh of ancient Egypt?', choices: ['Nefertiti', 'Cleopatra VII', 'Hatshepsut', 'Ramesses III'], correct: 1, cat: 'HISTORY', diff: 'HARD' },
  { prompt: 'In which year did Napoleon Bonaparte die?', choices: ['1815', '1819', '1821', '1825'], correct: 2, cat: 'HISTORY', diff: 'HARD' },
  { prompt: 'Which war lasted from 1914 to 1918?', choices: ['World War II', 'Crimean War', 'World War I', 'Boer War'], correct: 2, cat: 'HISTORY', diff: 'EASY' },

  // SCIENCE
  { prompt: 'What is the chemical symbol for water?', choices: ['WA', 'W', 'HO', 'H2O'], correct: 3, cat: 'SCIENCE', diff: 'EASY' },
  { prompt: 'How many bones are in the adult human body?', choices: ['196', '206', '216', '226'], correct: 1, cat: 'SCIENCE', diff: 'MEDIUM' },
  { prompt: 'What is the speed of light in vacuum (km/s)?', choices: ['300,000', '200,000', '400,000', '150,000'], correct: 0, cat: 'SCIENCE', diff: 'MEDIUM' },
  { prompt: 'Which element has the atomic number 1?', choices: ['Helium', 'Hydrogen', 'Oxygen', 'Carbon'], correct: 1, cat: 'SCIENCE', diff: 'EASY' },
  { prompt: 'What is the powerhouse of the cell?', choices: ['Nucleus', 'Ribosome', 'Mitochondria', 'Vacuole'], correct: 2, cat: 'SCIENCE', diff: 'EASY' },
  { prompt: 'Which planet is closest to the Sun?', choices: ['Venus', 'Earth', 'Mercury', 'Mars'], correct: 2, cat: 'SCIENCE', diff: 'EASY' },
  { prompt: 'What is the boiling point of water at sea level (°C)?', choices: ['90', '95', '100', '105'], correct: 2, cat: 'SCIENCE', diff: 'EASY' },
  { prompt: 'DNA stands for?', choices: ['Deoxyribonucleic Acid', 'Double Nitrogen Acid', 'Dinucleotide Acid', 'Denatured Nuclear Acid'], correct: 0, cat: 'SCIENCE', diff: 'MEDIUM' },
  { prompt: 'Which gas do plants absorb during photosynthesis?', choices: ['Oxygen', 'Nitrogen', 'CO2', 'Hydrogen'], correct: 2, cat: 'SCIENCE', diff: 'EASY' },
  { prompt: 'What is the hardest natural substance on Earth?', choices: ['Steel', 'Titanium', 'Diamond', 'Quartz'], correct: 2, cat: 'SCIENCE', diff: 'EASY' },
  { prompt: 'How many chromosomes does a normal human cell have?', choices: ['23', '44', '46', '48'], correct: 2, cat: 'SCIENCE', diff: 'MEDIUM' },
  { prompt: 'What is the most abundant gas in Earth\'s atmosphere?', choices: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Argon'], correct: 1, cat: 'SCIENCE', diff: 'EASY' },

  // MATHEMATICS
  { prompt: 'What is the value of π (pi) to 2 decimal places?', choices: ['3.12', '3.14', '3.16', '3.18'], correct: 1, cat: 'MATHEMATICS', diff: 'EASY' },
  { prompt: 'What is the square root of 144?', choices: ['11', '12', '13', '14'], correct: 1, cat: 'MATHEMATICS', diff: 'EASY' },
  { prompt: 'What is 15% of 200?', choices: ['25', '30', '35', '40'], correct: 1, cat: 'MATHEMATICS', diff: 'EASY' },
  { prompt: 'How many sides does a hexagon have?', choices: ['5', '6', '7', '8'], correct: 1, cat: 'MATHEMATICS', diff: 'EASY' },
  { prompt: 'What is 2^10?', choices: ['512', '1024', '2048', '256'], correct: 1, cat: 'MATHEMATICS', diff: 'MEDIUM' },
  { prompt: 'What is the sum of angles in a triangle?', choices: ['90°', '120°', '180°', '360°'], correct: 2, cat: 'MATHEMATICS', diff: 'EASY' },
  { prompt: 'What is the Fibonacci number after 13?', choices: ['18', '19', '20', '21'], correct: 3, cat: 'MATHEMATICS', diff: 'MEDIUM' },
  { prompt: 'What is the value of e to 2 decimal places?', choices: ['2.61', '2.71', '2.81', '2.91'], correct: 1, cat: 'MATHEMATICS', diff: 'HARD' },
  { prompt: 'What is the prime factorization of 360?', choices: ['2³×3²×5', '2⁴×3×5', '2²×3²×10', '2³×3×15'], correct: 0, cat: 'MATHEMATICS', diff: 'HARD' },
  { prompt: 'What is the derivative of sin(x)?', choices: ['-cos(x)', 'cos(x)', '-sin(x)', 'tan(x)'], correct: 1, cat: 'MATHEMATICS', diff: 'HARD' },
  { prompt: 'How many edges does a cube have?', choices: ['8', '10', '12', '14'], correct: 2, cat: 'MATHEMATICS', diff: 'MEDIUM' },
  { prompt: 'What is 7! (7 factorial)?', choices: ['2520', '5040', '720', '40320'], correct: 1, cat: 'MATHEMATICS', diff: 'MEDIUM' },
  { prompt: 'What is the GCD of 48 and 18?', choices: ['3', '6', '9', '12'], correct: 1, cat: 'MATHEMATICS', diff: 'HARD' },
  { prompt: 'What is log₂(64)?', choices: ['4', '5', '6', '7'], correct: 2, cat: 'MATHEMATICS', diff: 'MEDIUM' },
];

async function main() {
  console.log('Seeding database...');

  // Create users
  const adminHash = await bcrypt.hash('admin123', 10);
  const player1Hash = await bcrypt.hash('player123', 10);
  const player2Hash = await bcrypt.hash('player123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@honzivatel.cz' },
    update: {},
    create: { email: 'admin@honzivatel.cz', username: 'admin', passwordHash: adminHash, isGuest: false },
  });
  await prisma.profile.upsert({
    where: { userId: admin.id },
    update: {},
    create: { userId: admin.id, bio: 'Admin user', stats: JSON.stringify({ elo: 1200, wins: 10, losses: 2, gamesPlayed: 12, avgResponseTime: 1500, streak: 3 }) },
  });

  const player1 = await prisma.user.upsert({
    where: { email: 'player1@test.cz' },
    update: {},
    create: { email: 'player1@test.cz', username: 'player1', passwordHash: player1Hash, isGuest: false },
  });
  await prisma.profile.upsert({
    where: { userId: player1.id },
    update: {},
    create: { userId: player1.id, bio: 'Test player 1', stats: JSON.stringify({ elo: 1050, wins: 5, losses: 4, gamesPlayed: 9, avgResponseTime: 2000, streak: 1 }) },
  });

  const player2 = await prisma.user.upsert({
    where: { email: 'player2@test.cz' },
    update: {},
    create: { email: 'player2@test.cz', username: 'player2', passwordHash: player2Hash, isGuest: false },
  });
  await prisma.profile.upsert({
    where: { userId: player2.id },
    update: {},
    create: { userId: player2.id, bio: 'Test player 2', stats: JSON.stringify({ elo: 980, wins: 3, losses: 5, gamesPlayed: 8, avgResponseTime: 2500, streak: 0 }) },
  });

  console.log('Created users: admin, player1, player2');

  // Seed questions
  for (const q of questions) {
    await prisma.question.create({
      data: {
        prompt: q.prompt,
        type: 'MULTIPLE_CHOICE',
        difficulty: q.diff,
        category: q.cat,
        tags: '[]',
        answerPayload: JSON.stringify({ choices: q.choices, correctIndex: q.correct }),
        createdBy: admin.id,
        approved: true,
      },
    });
  }
  console.log(`Created ${questions.length} questions`);

  // Seed czechia map
  const mapTerritories = CZECHIA_MAP.territories.map((t) => ({
    id: t.id,
    name: t.name,
    displayName: t.name,
    coords: t.centroid,
    svgPath: `M ${t.points.split(' ').join(' L ')} Z`,
  }));

  await prisma.mapDefinition.upsert({
    where: { slug: 'czechia' },
    update: {},
    create: {
      name: CZECHIA_MAP.name,
      slug: CZECHIA_MAP.slug,
      territories: JSON.stringify(mapTerritories),
      adjacency: JSON.stringify(CZECHIA_MAP.adjacency),
      isDefault: true,
    },
  });
  console.log('Created czechia map');

  console.log('Seeding complete!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
