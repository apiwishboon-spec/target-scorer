import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET /api/scores - Get high scores
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const levelId = searchParams.get('levelId');
    const limit = parseInt(searchParams.get('limit') || '10');
    
    const where = levelId ? { levelId } : {};
    
    const scores = await db.highScore.findMany({
      where,
      orderBy: [
        { score: 'desc' },
        { createdAt: 'desc' },
      ],
      take: limit,
    });
    
    return NextResponse.json({ scores });
  } catch (error) {
    console.error('Error fetching scores:', error);
    return NextResponse.json(
      { error: 'Failed to fetch scores' },
      { status: 500 }
    );
  }
}

// POST /api/scores - Save a high score
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { playerName, score, levelId, accuracy, shotsFired, hits } = body;
    
    if (!playerName || score === undefined || !levelId) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }
    
    const highScore = await db.highScore.create({
      data: {
        playerName,
        score,
        levelId,
        accuracy: accuracy || 0,
        shotsFired: shotsFired || 0,
        hits: hits || 0,
      },
    });
    
    return NextResponse.json({ highScore });
  } catch (error) {
    console.error('Error saving score:', error);
    return NextResponse.json(
      { error: 'Failed to save score' },
      { status: 500 }
    );
  }
}
