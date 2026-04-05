import { config } from '../config';

// ---------------------------------------------------------------
// Firebase Cloud Messaging (FCM) notification service
// TODO: Create a Firebase project at https://console.firebase.google.com
//       then fill in FIREBASE_* env vars and uncomment the admin init below
// ---------------------------------------------------------------

let firebaseReady = false;

// Uncomment when Firebase is configured:
// import admin from 'firebase-admin';
// if (!admin.apps.length && config.firebase.projectId) {
//   admin.initializeApp({
//     credential: admin.credential.cert({
//       projectId: config.firebase.projectId,
//       clientEmail: config.firebase.clientEmail,
//       privateKey: config.firebase.privateKey,
//     }),
//   });
//   firebaseReady = true;
// }

export interface NotificationPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

// Send to a specific FCM device token
export async function sendToToken(token: string, payload: NotificationPayload): Promise<void> {
  if (!firebaseReady) {
    console.log('[FCM stub] Would send to token:', token, payload);
    return;
  }
  // const admin = await import('firebase-admin');
  // await admin.messaging().send({
  //   token,
  //   notification: { title: payload.title, body: payload.body },
  //   data: payload.data,
  // });
}

// Send to a topic (e.g. team_espn_id — users subscribe per team)
export async function sendToTopic(topic: string, payload: NotificationPayload): Promise<void> {
  if (!firebaseReady) {
    console.log('[FCM stub] Would send to topic:', topic, payload);
    return;
  }
  // const admin = await import('firebase-admin');
  // await admin.messaging().send({
  //   topic,
  //   notification: { title: payload.title, body: payload.body },
  //   data: payload.data,
  // });
}

// ---------------------------------------------------------------
// High-level notification helpers
// ---------------------------------------------------------------

export async function notifyScoreUpdate(
  homeTeam: string,
  awayTeam: string,
  homeScore: number,
  awayScore: number,
  espnGameId: string,
): Promise<void> {
  const topic = `game_${espnGameId}`;
  await sendToTopic(topic, {
    title: `${awayTeam} @ ${homeTeam}`,
    body: `${awayTeam} ${awayScore} — ${homeTeam} ${homeScore}`,
    data: { gameId: espnGameId, type: 'score_update' },
  });
}

export async function notifyGameStart(
  homeTeam: string,
  awayTeam: string,
  espnGameId: string,
): Promise<void> {
  // Notify both team topics
  for (const topic of [`game_${espnGameId}`]) {
    await sendToTopic(topic, {
      title: 'Game Starting!',
      body: `${awayTeam} at ${homeTeam} is underway`,
      data: { gameId: espnGameId, type: 'game_start' },
    });
  }
}

export async function notifyGameFinal(
  homeTeam: string,
  awayTeam: string,
  homeScore: number,
  awayScore: number,
  espnGameId: string,
): Promise<void> {
  const winner = homeScore > awayScore ? homeTeam : awayTeam;
  await sendToTopic(`game_${espnGameId}`, {
    title: 'Final',
    body: `${awayTeam} ${awayScore} — ${homeTeam} ${homeScore} | ${winner} wins`,
    data: { gameId: espnGameId, type: 'game_final' },
  });
}

// Re-export config for check
export { config };
