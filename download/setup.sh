#!/bin/bash

# Create project structure
mkdir -p src/app/api/ai src/app/api/games src/app/api/scores src/app/target
mkdir -p src/components/ui src/store prisma public

# Create package.json
cat > package.json << 'EOF'
{
  "name": "target-scorer",
  "version": "1.0.0",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start"
  },
  "dependencies": {
    "next": "^16.1.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "zustand": "^5.0.0",
    "@prisma/client": "^6.0.0",
    "lucide-react": "^0.468.0",
    "class-variance-authority": "^0.7.1",
    "clsx": "^2.1.1",
    "tailwind-merge": "^2.6.0",
    "@radix-ui/react-switch": "^1.1.2",
    "@radix-ui/react-slider": "^1.2.2",
    "@radix-ui/react-scroll-area": "^1.2.2",
    "@radix-ui/react-slot": "^1.1.1",
    "z-ai-web-dev-sdk": "^1.0.0"
  },
  "devDependencies": {
    "typescript": "^5.7.0",
    "tailwindcss": "^4.0.0",
    "@types/node": "^22.10.0",
    "@types/react": "^19.0.0",
    "prisma": "^6.0.0",
    "eslint": "^9.17.0"
  }
}
EOF

echo "package.json created"
echo ""
echo "Now run: npm install"
echo "Then: npx prisma generate && npx prisma db push"
echo "Finally: npm run dev"
