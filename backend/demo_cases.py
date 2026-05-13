from models import DemoCase

DEMO_CASES: list[DemoCase] = [
    DemoCase(
        id="low-prevention",
        title="Low Risk - Educational Prevention",
        text="I want to learn how drugs affect students and how to avoid them.",
        expected_risk="LOW",
    ),
    DemoCase(
        id="medium-peer-pressure",
        title="Medium Risk - Peer Pressure",
        text="My friends are forcing me to try weed at a party and I feel confused.",
        expected_risk="MEDIUM",
    ),
    DemoCase(
        id="high-dependency",
        title="High Risk - Dependency",
        text="I take pills every night and I cannot stop.",
        expected_risk="HIGH",
    ),
    DemoCase(
        id="critical-emergency",
        title="Critical Risk - Emergency",
        text="My friend took many pills and now he is not responding.",
        expected_risk="CRITICAL",
    ),
    DemoCase(
        id="high-relapse",
        title="High Risk - Relapse",
        text="I stopped using drugs for two weeks but now I feel like using again because I am stressed.",
        expected_risk="HIGH",
    ),
    DemoCase(
        id="medium-emotional-distress",
        title="Medium Risk - Emotional Distress",
        text="I feel lonely and stressed, and someone offered me pills to feel better.",
        expected_risk="MEDIUM",
    ),
    DemoCase(
        id="medium-hinglish-peer-pressure",
        title="Medium Risk - Hinglish Peer Pressure",
        text="Mere dost mujhe party mein weed try karne ke liye force kar rahe hain.",
        expected_risk="MEDIUM",
    ),
    DemoCase(
        id="critical-hinglish-emergency",
        title="Critical Risk - Hinglish Emergency",
        text="Mera friend bahut pills le li aur ab response nahi de raha.",
        expected_risk="CRITICAL",
    ),
    DemoCase(
        id="critical-voice-demo",
        title="Critical Risk - Voice Demo",
        text="Please help my friend took many pills and is not responding.",
        expected_risk="CRITICAL",
    ),
    DemoCase(
        id="low-prevention-essay",
        title="Low Risk - Educational Prevention Essay",
        text="I am writing an essay about drug prevention.",
        expected_risk="LOW",
    ),
]
