import { GuideHubPage, GuideSectionPage } from "./GuidePages.tsx"
import { LISTENING_GUIDE } from "./listening-content.ts"
import { READING_GUIDE } from "./reading-content.ts"
import { WRITING_GUIDE } from "./writing-content.ts"

export const ListeningGuide = () => <GuideHubPage guide={LISTENING_GUIDE} />
export const ListeningGuideSection = () => <GuideSectionPage guide={LISTENING_GUIDE} />
export const ReadingGuide = () => <GuideHubPage guide={READING_GUIDE} />
export const ReadingGuideSection = () => <GuideSectionPage guide={READING_GUIDE} />
export const WritingGuide = () => <GuideHubPage guide={WRITING_GUIDE} />
export const WritingGuideSection = () => <GuideSectionPage guide={WRITING_GUIDE} />
