/**
 * Passport OAuth Configuration
 */

import passport from "passport";
import { Strategy as AppleStrategy } from "passport-apple";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { findOrCreateUserByApple, findOrCreateUserByGoogle } from "../services/oauthService.js";
import { env } from "./env.js";

// ============================================
// Google OAuth Strategy
// ============================================

if (env.oauth.google.clientId && env.oauth.google.clientSecret) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: env.oauth.google.clientId,
        clientSecret: env.oauth.google.clientSecret,
        callbackURL: env.oauth.google.callbackUrl,
      },
      async (
        _accessToken: string,
        _refreshToken: string,
        profile: any,
        done: (error: any, user?: any | false) => void
      ) => {
        try {
          // メールアドレスを取得
          const email = profile.emails?.[0]?.value;
          if (!email) {
            return done(
              new Error("メールアドレスが取得できませんでした"),
              false
            );
          }

          if (profile._json?.email_verified !== true) {
            return done(new Error("Google のメールアドレスが未確認です"), false);
          }
          const user = await findOrCreateUserByGoogle(
            profile.id,
            email,
            profile.displayName || email.split("@")[0],
            profile.photos?.[0]?.value
          );
          return done(null, user);
        } catch (error) {
          return done(error, false);
        }
      }
    )
  );
}

// ============================================
// Apple OAuth Strategy
// ============================================

if (env.oauth.apple.clientId && env.oauth.apple.teamId) {
  passport.use(
    new AppleStrategy(
      {
        clientID: env.oauth.apple.clientId,
        teamID: env.oauth.apple.teamId,
        keyID: env.oauth.apple.keyId,
        privateKeyLocation: env.oauth.apple.privateKeyPath,
        callbackURL: env.oauth.apple.callbackUrl,
        passReqToCallback: false,
      },
      async (
        _accessToken: string,
        _refreshToken: string,
        _idToken: string,
        profile: any,
        done: (error: any, user?: any | false) => void
      ) => {
        try {
          // Appleの場合、profile.idがユーザーの一意識別子
          const appleId = profile.id;
          const email = profile.email;

          const name = profile.name?.firstName
            ? `${profile.name.firstName} ${profile.name.lastName || ""}`.trim()
            : undefined;
          const user = await findOrCreateUserByApple(appleId, email, name);
          return done(null, user);
        } catch (error) {
          return done(error, false);
        }
      }
    )
  );
}

export default passport;
