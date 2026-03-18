import { NextRequest, NextResponse } from 'next/server';
import ZAI from 'z-ai-web-dev-sdk';

// AI Calibration - Detect target position in camera frame
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, imageData, targetInfo, beforeImage, afterImage } = body;

    const zai = await ZAI.create();

    if (action === 'calibrate') {
      // Use VLM to detect target position in the camera frame
      const prompt = `You are analyzing a camera feed for a target shooting game. 
      
I need you to detect where the physical target (typically a circular target with concentric rings) is positioned in this camera image.

Look for:
1. A circular target (could be white with black rings, or any colored target)
2. The target might be projected on a wall or be a physical target
3. It could have concentric circles with a center/bullseye

Respond with a JSON object containing:
{
  "detected": boolean (true if target found),
  "centerX": number (0-100, percentage from left),
  "centerY": number (0-100, percentage from top),
  "estimatedSize": number (0-100, relative size of target),
  "confidence": number (0-1, how confident in detection),
  "description": string (brief description of what you see)
}

If no target is detected, set detected=false and explain in description.
Only output the JSON, no other text.`;

      const response = await zai.chat.completions.createVision({
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: imageData } }
            ]
          }
        ],
        thinking: { type: 'disabled' }
      });

      const content = response.choices[0]?.message?.content || '';
      
      // Parse JSON from response
      let calibrationResult;
      try {
        // Try to extract JSON from the response
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          calibrationResult = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found in response');
        }
      } catch {
        calibrationResult = {
          detected: false,
          description: content,
          confidence: 0
        };
      }

      return NextResponse.json({
        success: true,
        calibration: calibrationResult
      });
    }

    if (action === 'score') {
      // Use VLM to detect if a hit occurred and calculate score
      const prompt = `You are analyzing frames from a target shooting camera for a rubber band gun game.

${targetInfo ? `Target information:
- Target center is at approximately ${targetInfo.centerX}%, ${targetInfo.centerY}% of the frame
- The target has ${targetInfo.rings} scoring rings
- Bullseye is the center, worth 100 points
- Outer rings decrease in value` : ''}

I need you to detect if there was a hit on the target (like a rubber band impact, dart, or any projectile).

Look for:
1. Motion blur indicating movement
2. Impact marks or changes on the target
3. Objects (like rubber bands) in flight or hitting the target

Respond with a JSON object:
{
  "hit": boolean (true if a hit is detected),
  "hitX": number (0-100, x position of hit, if detected),
  "hitY": number (0-100, y position of hit, if detected),
  "estimatedScore": number (0-100, estimated score based on distance from center),
  "confidence": number (0-1),
  "description": string (what you observed)
}

Only output the JSON, no other text.`;

      const response = await zai.chat.completions.createVision({
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: imageData } }
            ]
          }
        ],
        thinking: { type: 'disabled' }
      });

      const content = response.choices[0]?.message?.content || '';
      
      let scoringResult;
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          scoringResult = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found in response');
        }
      } catch {
        scoringResult = {
          hit: false,
          description: content,
          confidence: 0
        };
      }

      return NextResponse.json({
        success: true,
        scoring: scoringResult
      });
    }

    if (action === 'analyze_shot') {
      // Compare two frames to detect motion/hit
      const prompt = `You are analyzing a target shooting game. Compare these two frames (before and after) to detect if a shot hit the target.

${targetInfo ? `Target information:
- Target center is at approximately ${targetInfo.centerX}%, ${targetInfo.centerY}% of the frame
- Bullseye (100 points) is at center
- Score decreases based on distance from center` : ''}

Look for:
1. Changes between frames (motion, impacts)
2. Projectiles (rubber bands, darts, etc.)
3. Impact marks on or near the target

Respond with JSON only:
{
  "changeDetected": boolean,
  "hitOnTarget": boolean,
  "hitX": number (0-100, x position),
  "hitY": number (0-100, y position),
  "score": number (0-100, based on distance from target center),
  "confidence": number (0-1),
  "description": string
}`;

      const response = await zai.chat.completions.createVision({
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: beforeImage } },
              { type: 'image_url', image_url: { url: afterImage } }
            ]
          }
        ],
        thinking: { type: 'disabled' }
      });

      const content = response.choices[0]?.message?.content || '';
      
      let analysisResult;
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          analysisResult = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found in response');
        }
      } catch {
        analysisResult = {
          changeDetected: false,
          hitOnTarget: false,
          description: content,
          confidence: 0
        };
      }

      return NextResponse.json({
        success: true,
        analysis: analysisResult
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });

  } catch (error) {
    console.error('AI API error:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
