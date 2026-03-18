import { db } from '@/lib/db';

async function seedLevels() {
  const levels = [
    {
      id: 'beginner',
      name: 'Beginner',
      difficulty: 1,
      targetSize: 200,
      bullseyeSize: 40,
      rings: 5,
      timeLimit: null,
    },
    {
      id: 'easy',
      name: 'Easy',
      difficulty: 2,
      targetSize: 180,
      bullseyeSize: 35,
      rings: 5,
      timeLimit: 120,
    },
    {
      id: 'medium',
      name: 'Medium',
      difficulty: 3,
      targetSize: 150,
      bullseyeSize: 30,
      rings: 6,
      timeLimit: 90,
    },
    {
      id: 'hard',
      name: 'Hard',
      difficulty: 4,
      targetSize: 120,
      bullseyeSize: 25,
      rings: 7,
      timeLimit: 60,
    },
    {
      id: 'expert',
      name: 'Expert',
      difficulty: 5,
      targetSize: 100,
      bullseyeSize: 20,
      rings: 8,
      timeLimit: 45,
    },
  ];

  for (const level of levels) {
    await db.level.upsert({
      where: { id: level.id },
      update: level,
      create: level,
    });
  }

  console.log('Levels seeded successfully');
}

seedLevels()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
