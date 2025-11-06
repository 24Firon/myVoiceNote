
import { Profile } from '../types';

export const formatToMarkdown = (content: string, profile: Profile): string => {
    const now = new Date();
    const date = now.toISOString().split('T')[0];
    const time = now.toTimeString().split(' ')[0].substring(0, 5);

    const frontmatter = `---
date: ${date}
source: myVoiceNote
model: Browser Web Speech API
profile: ${profile.name}
---
`;

    const header = `\n\n## ${time}\n`;
    
    return frontmatter + header + content;
};