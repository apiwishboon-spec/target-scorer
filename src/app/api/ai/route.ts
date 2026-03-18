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
      const prompt = `You are a computer vision system analyzing a camera feed for a target shooting game.

TASK: Detect and locate the circular target in this image.

WHAT TO LOOK FOR:
1. A circular or round target shape (could be printed, projected, or physical)
2. Concentric rings or circles (bullseye pattern)
3. Common colors: white/black rings, red bullseye, or any target pattern
4. The target may be on a wall, board, or stand

CRITICAL: Only respond if you are confident you see a real target, not just random shapes.

Respond with JSON only:
{
  "detected": boolean,
  "centerX": number (0-100, percentage from left edge),
  "centerY": number (0-100, percentage from top edge),
  "estimatedSize": number (10-80, approximate diameter as percentage of frame width),
  "confidence": number (0.0-1.0, be honest about certainty),
  "description": string (brief description)
}

If no clear target is visible, set detected=false.
Only output valid JSON.`;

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
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          calibrationResult = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found in response');
        }
      } catch {
        calibrationResult = {
          detected: false,
          description: 'Could not parse AI response',
          confidence: 0
        };
      }

      return NextResponse.json({
        success: true,
        calibration: calibrationResult
      });
    }

    if (action === 'analyze_shot') {
      // Compare two frames to detect rubber band shot
      const prompt = `You are a precision shot detection system for a rubber band gun target game.

TASK: Compare the BEFORE and AFTER images to detect if a rubber band was shot at the target.

${targetInfo ? `TARGET LOCATION: Center is at ${targetInfo.centerX}%, ${targetInfo.centerY}% of the frame` : ''}

CRITICAL DETECTION RULES:
1. ONLY detect a hit if you see a RUBBER BAND or clear projectile impact
2. Small movements, lighting changes, or camera noise should be IGNORED
3. A rubber band appears as a thin, elongated object (often tan, brown, or colorful)
4. Motion blur from a fast-moving object is a sign of a shot
5. A clear impact mark on the target is a sign of a hit

DO NOT DETECT:
- Background movement (people walking, curtains moving)
- Lighting changes
- Camera shake or noise
- Shadows shifting
- Any motion not clearly related to a projectile

Respond with JSON only:
{
  "changeDetected": boolean (any change between frames),
  "hitOnTarget": boolean (ONLY true if you see an actual rubber band/projectile hitting),
  "hitX": number (0-100, x position of where rubber band hit),
  "hitY": number (0-100, y position of where rubber band hit),
  "score": number (0-100, based on distance from target center),
  "confidence": number (0.0-1.0, be conservative - only high confidence if clearly seen),
  "description": string (describe what you observed)
}

IMPORTANT: When in doubt, set hitOnTarget=false. False negatives are better than false positives.`;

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
          description: 'Could not parse AI response',
          confidence: 0
        };
      }

      return NextResponse.json({
        success: true,
        analysis: analysisResult
      });
    }

    if (action === 'detect_rubber_band') {
      // Single frame rubber band detection
      const prompt = `You are a rubber band detection system for a target shooting game.

TASK: Look for a rubber band in this image.

WHAT A RUBBER BAND LOOKS LIKE:
- Small, thin, elongated object
- Usually tan, brown, orange, or colored (not white like paper)
- Can appear as a curved line or loop shape
- May be blurry if in motion (fast moving)

IMPORTANT: Do NOT detect:
- White or light-colored thin objects (likely not rubber bands)
- Straight lines (edges, wires, etc.)
- Large objects
- Static background elements

Respond with JSON only:
{
  "detected": boolean,
  "x": number (0-100, center x position if detected),
  "y": number (0-100, center y position if detected),
  "inFlight": boolean (true if appears to be moving),
  "confidence": number (0.0-1.0),
  "description": string
}`;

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

      let detectionResult;
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          detectionResult = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found in response');
        }
      } catch {
        detectionResult = {
          detected: false,
          description: 'Could not parse AI response',
          confidence: 0
        };
      }

      return NextResponse.json({
        success: true,
        detection: detectionResult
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
