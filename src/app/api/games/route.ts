import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/games - Get game history
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '20');
    
    const games = await db.game.findMany({
      orderBy: { startedAt: 'desc' },
      take: limit,
      include: {
        level: true,
        shots: {
          orderBy: { timestamp: 'asc' },
        },
      },
    });
    
    return NextResponse.json({ games });
  } catch (error) {
    console.error('Error fetching games:', error);
    return NextResponse.json(
      { error: 'Failed to fetch games' },
      { status: 500 }
    );
  }
}

// POST /api/games - Create a new game
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { levelId, playerName } = body;
    
    if (!levelId) {
      return NextResponse.json(
        { error: 'Level ID is required' },
        { status: 400 }
      );
    }
    
    // Verify level exists
    const level = await db.level.findUnique({
      where: { id: levelId },
    });
    
    if (!level) {
      return NextResponse.json(
        { error: 'Level not found' },
        { status: 404 }
      );
    }
    
    const game = await db.game.create({
      data: {
        levelId,
        playerName: playerName || 'Anonymous',
        status: 'active',
      },
    });
    
    return NextResponse.json({ game });
  } catch (error) {
    console.error('Error creating game:', error);
    return NextResponse.json(
      { error: 'Failed to create game' },
      { status: 500 }
    );
  }
}
