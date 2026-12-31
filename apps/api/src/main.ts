import "reflect-metadata";
import "dotenv/config";
import { NestFactory, APP_GUARD } from "@nestjs/core";
import { Module, Inject, Controller, Get, Post, Put, Delete, Body, Param, Req, Res, Injectable, CanActivate, ExecutionContext, UseGuards, BadRequestException, UnauthorizedException, ConflictException, NotFoundException, ServiceUnavailableException, HttpException, OnModuleDestroy } from "@nestjs/common";
import { JwtModule, JwtService } from "@nestjs/jwt";
import { ThrottlerModule, ThrottlerGuard, Throttle } from "@nestjs/throttler";
import { SwaggerModule, DocumentBuilder, ApiBearerAuth } from "@nestjs/swagger";
import { PrismaClient, Prisma } from "@prisma/client";
import { OAuth2Client } from "google-auth-library";
import helmet from "helmet";
import { z } from "zod";
import {randomBytes} from "node:crypto";
import {passwordChangeSchema,deleteAccountSchema,publicUser,validSessionVersion,validGoogleDeletionIdentity} from "./account";
import type { Request, Response } from "express";
import { authSchema,registerSchema,subscriptionSchema,methodSchema,chargeSchema,expectedCharge,dateOnly,scheduledChargeId,LEGAL_VERSION } from "./domain";
import {GOOGLE_WEB_ORIGIN,GOOGLE_HANDOFF_COOKIE,GOOGLE_HANDOFF_AUDIENCE,GOOGLE_HANDOFF_OPTIONS,readCookie,validGoogleCsrf} from "./google-return";
import {forgotSchema,resetSchema,newResetCode,resetDigest,RESET_MINUTES,RESET_COOLDOWN_MS} from "./password-reset";
import {mailReady,sendMail,welcomeMessage,resetMessage,gmailBetaMessage,type Language} from "./mail";
import {GMAIL_BETA_RECIPIENT,gmailBetaSchema,GmailBetaRateLimit,DAY,canManageGmailBeta,betaStatus,gmailBetaApprovalSchema} from "./gmail-beta";
import {reviewSchema,savingSchema,periodSchema,validPeriodRows} from "./insights";
import { hashPassword,verifyPassword,requiredSecret } from "./security";
type AuthReq=Request & {userId:string;sessionVersion:number};
function parse<S extends z.ZodTypeAny>(schema:S,body:unknown):z.output<S>{const r=schema.safeParse(body);if(!r.success)throw new BadRequestException(r.error.issues.map(i=>i.path.join(".")+": "+i.message));return r.data;}
@Injectable() class DB extends PrismaClient implements OnModuleDestroy {async onModuleDestroy(){await this.$disconnect();}}
@Injectable() class AuthGuard implements CanActivate {
 constructor(@Inject(JwtService) private jwt:JwtService,@Inject(DB) private db:DB){}
 async canActivate(ctx:ExecutionContext){
  const req=ctx.switchToHttp().getRequest<AuthReq>();const token=req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];if(!token)throw new UnauthorizedException();
  let claims;try{claims=await this.jwt.verifyAsync(token,{algorithms:["HS256"],issuer:"recurivo",audience:"recurivo-web"});if(typeof claims.sub!=="string")throw new Error();}catch{throw new UnauthorizedException("Invalid or expired session");}
  const user=await this.db.user.findUnique({where:{id:claims.sub},select:{sessionVersion:true}});
  if(!user||!validSessionVersion(claims.ver,user.sessionVersion))throw new UnauthorizedException("Invalid or expired session");
  req.userId=claims.sub;req.sessionVersion=user.sessionVersion;return true;
 }
}
@Controller("auth") @Throttle({default:{limit:8,ttl:60000}})
class AuthController{
 private readonly gmailBetaLimit=new GmailBetaRateLimit();
 constructor(@Inject(DB) private db:DB,@Inject(JwtService) private jwt:JwtService){}
 private async token(user:Parameters<typeof publicUser>[0]&{sessionVersion:number}){return {token:await this.jwt.signAsync({sub:user.id,ver:user.sessionVersion}),user:publicUser(user)};}
 @Post("register") async register(@Body() raw:unknown){const {name,email,password,legalVersion,lang}=parse(registerSchema,raw);try{const u=await this.db.user.create({data:{name,email,passwordHash:await hashPassword(password),...(legalVersion?{legalVersion,legalAcceptedAt:new Date()}: {})}});void sendMail(u.email,welcomeMessage(u.name,lang));return this.token(u);}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==="P2002")throw new ConflictException("Account already exists");throw e;}}
 @Post("login") async login(@Body() raw:unknown){const {email,password}=parse(authSchema,raw);const u=await this.db.user.findUnique({where:{email}});if(!u?.passwordHash||!await verifyPassword(password,u.passwordHash))throw new UnauthorizedException("Invalid credentials");return this.token(u);}
 private async googleUser(credential:string,legalVersion?:typeof LEGAL_VERSION,lang:Language="es"){const audience=process.env.GOOGLE_CLIENT_ID;if(!audience)throw new ServiceUnavailableException("Google sign-in not configured");let p;try{p=(await new OAuth2Client(audience).verifyIdToken({idToken:credential,audience})).getPayload();}catch{throw new UnauthorizedException("Invalid Google credential");}if(!p?.email||!p.email_verified||!p.sub)throw new UnauthorizedException("Verified Google email required");const existing=await this.db.user.findUnique({where:{googleSub:p.sub}});if(existing)return legalVersion&&existing.legalVersion!==legalVersion?await this.db.user.update({where:{id:existing.id},data:{legalVersion,legalAcceptedAt:new Date()}}):existing;const email=p.email.toLowerCase();if(await this.db.user.findUnique({where:{email}}))throw new ConflictException("Existing account: use your original sign-in method");try{const u=await this.db.user.create({data:{email,name:p.name||email,googleSub:p.sub,...(legalVersion?{legalVersion,legalAcceptedAt:new Date()}: {})}});void sendMail(u.email,welcomeMessage(u.name,lang));return u;}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==="P2002")throw new ConflictException("Account already exists");throw e;}}
 @Post("google") async google(@Body() raw:unknown){const {credential,legalVersion,lang}=parse(z.object({credential:z.string().min(20).max(10000),legalVersion:z.literal(LEGAL_VERSION).optional(),lang:z.enum(["es","en"]).default("es")}).strict(),raw);return this.token(await this.googleUser(credential,legalVersion,lang));}
 // Google Identity Services POSTs the ID credential to the first-party login URI.
 @Post("google/callback") async googleCallback(@Body() raw:unknown,@Req() req:Request,@Res() res:Response){
  res.set("Cache-Control","no-store");
  const d=z.object({credential:z.string().min(20).max(10000),g_csrf_token:z.string().min(1).max(512)}).safeParse(raw);
  if(!d.success||!validGoogleCsrf(req.headers.cookie,d.data.g_csrf_token))return res.redirect(303,GOOGLE_WEB_ORIGIN+"/?google=invalid");
  try{
   const u=await this.googleUser(d.data.credential,undefined,req.get("accept-language")?.toLowerCase().startsWith("en")?"en":"es");
   const handoff=await this.jwt.signAsync({sub:u.id,ver:u.sessionVersion},{audience:GOOGLE_HANDOFF_AUDIENCE,expiresIn:"2m"});
   res.cookie(GOOGLE_HANDOFF_COOKIE,handoff,{...GOOGLE_HANDOFF_OPTIONS,maxAge:120000});
   return res.redirect(303,GOOGLE_WEB_ORIGIN+"/?google=return");
  }catch(e){return res.redirect(303,GOOGLE_WEB_ORIGIN+"/?google="+(e instanceof ConflictException?"conflict":e instanceof UnauthorizedException?"invalid":"error"));}
 }
 @Post("google/complete") async googleComplete(@Req() req:Request,@Res() res:Response){
  res.set("Cache-Control","no-store");
  if(req.get("origin")!==GOOGLE_WEB_ORIGIN)return res.status(403).json({message:"Invalid origin"});
  const handoff=readCookie(req.headers.cookie,GOOGLE_HANDOFF_COOKIE);
  if(!handoff)return res.status(401).json({message:"Google sign-in expired"});
  let claims;try{claims=await this.jwt.verifyAsync(handoff,{algorithms:["HS256"],issuer:"recurivo",audience:GOOGLE_HANDOFF_AUDIENCE});if(typeof claims.sub!=="string")throw new Error()}catch{res.clearCookie(GOOGLE_HANDOFF_COOKIE,GOOGLE_HANDOFF_OPTIONS);return res.status(401).json({message:"Google sign-in expired"});}
  const user=await this.db.user.findUnique({where:{id:claims.sub}});
  if(!user||!validSessionVersion(claims.ver,user.sessionVersion)){res.clearCookie(GOOGLE_HANDOFF_COOKIE,GOOGLE_HANDOFF_OPTIONS);return res.status(401).json({message:"Google sign-in expired"});}
  const response=await this.token(user);
  res.clearCookie(GOOGLE_HANDOFF_COOKIE,GOOGLE_HANDOFF_OPTIONS);
  return res.json(response);
 }
 @Get("me") @UseGuards(AuthGuard) async me(@Req() req:AuthReq){const u=await this.db.user.findUnique({where:{id:req.userId}});if(!u)throw new UnauthorizedException();return publicUser(u);}
 @Post("password") @UseGuards(AuthGuard) async password(@Req() req:AuthReq,@Body() raw:unknown){
  const d=parse(passwordChangeSchema,raw),u=await this.db.user.findUnique({where:{id:req.userId}});
  if(!u||u.sessionVersion!==req.sessionVersion)throw new UnauthorizedException();
  if(!u.passwordHash)throw new BadRequestException("Password is managed by Google");
  if(!await verifyPassword(d.currentPassword,u.passwordHash))throw new UnauthorizedException("Current password is incorrect");
  const passwordHash=await hashPassword(d.newPassword);
  const out=await this.db.user.updateMany({where:{id:u.id,sessionVersion:u.sessionVersion,passwordHash:u.passwordHash},data:{passwordHash,sessionVersion:{increment:1},passwordResetHash:null,passwordResetExpiresAt:null}});
  if(!out.count)throw new ConflictException("Account changed; sign in again");
  return this.token({...u,passwordHash,sessionVersion:u.sessionVersion+1});
 }
 private async betaManager(userId:string){
  return canManageGmailBeta(await this.db.user.findUnique({where:{id:userId},select:{email:true,googleSub:true}}));
 }
 @Get("gmail-beta-status") @UseGuards(AuthGuard) @Throttle({default:{limit:60,ttl:60000}}) async gmailBetaStatus(@Req() req:AuthReq){
  return betaStatus(await this.db.gmailBetaRequest.findUnique({where:{userId:req.userId}}),await this.betaManager(req.userId));
 }
 @Post("gmail-beta-request") @UseGuards(AuthGuard) @Throttle({default:{limit:5,ttl:3600000}}) async gmailBetaRequest(@Req() req:AuthReq,@Body() raw:unknown){
  const {email}=parse(gmailBetaSchema,raw),now=new Date(),cutoff=new Date(now.getTime()-DAY),userId=req.userId;
  const status=()=>this.gmailBetaStatus(req);
  try{await this.db.gmailBetaRequest.upsert({where:{userId},create:{userId,email},update:{}});}catch(e){if(!(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==="P2002"))throw e;}
  const reserved=await this.db.gmailBetaRequest.updateMany({where:{userId,approvedAt:null,AND:[{OR:[{lastSentAt:null},{lastSentAt:{lte:cutoff}}]},{OR:[{sendingAt:null},{sendingAt:{lte:cutoff}}]}]},data:{sendingAt:now}});
  if(!reserved.count)return status();
  const release=()=>this.db.gmailBetaRequest.updateMany({where:{userId,sendingAt:now},data:{sendingAt:null}});
  if(!mailReady()){await release();throw new ServiceUnavailableException("Request email service unavailable");}
  if(!this.gmailBetaLimit.reserve(userId)){await release();throw new HttpException("Request limit reached",429);}
  if(!await sendMail(GMAIL_BETA_RECIPIENT,gmailBetaMessage(email))){
   this.gmailBetaLimit.release(userId);await release();
   throw new ServiceUnavailableException("Request email could not be sent");
  }
  await this.db.gmailBetaRequest.updateMany({where:{userId,sendingAt:now},data:{email,lastSentAt:new Date(),sendingAt:null}});
  return status();
 }
 @Get("gmail-beta-admin") @UseGuards(AuthGuard) @Throttle({default:{limit:30,ttl:60000}}) async gmailBetaAdmin(@Req() req:AuthReq){
  if(!await this.betaManager(req.userId))throw new UnauthorizedException();
  return this.db.gmailBetaRequest.findMany({where:{OR:[{lastSentAt:{not:null}},{approvedAt:{not:null}}]},select:{userId:true,email:true,lastSentAt:true,approvedAt:true},orderBy:[{approvedAt:{sort:"asc",nulls:"first"}},{lastSentAt:"desc"}],take:200});
 }
 @Post("gmail-beta-approve") @UseGuards(AuthGuard) @Throttle({default:{limit:30,ttl:60000}}) async gmailBetaApprove(@Req() req:AuthReq,@Body() raw:unknown){
  if(!await this.betaManager(req.userId))throw new UnauthorizedException();
  const d=parse(gmailBetaApprovalSchema,raw);
  const user=await this.db.user.findUnique({where:"userId" in d?{id:d.userId}:{email:d.accountEmail},select:{id:true}});
  if(!user)throw new NotFoundException("Recurivo account not found");
  const row=await this.db.gmailBetaRequest.upsert({where:{userId:user.id},create:{userId:user.id,email:d.email},update:{}});
  if("userId" in d && row.email!==d.email)throw new ConflictException("Request changed; refresh the list");
  const now=new Date();
  const updated=await this.db.gmailBetaRequest.updateMany({where:{userId:user.id,email:row.email,OR:[{sendingAt:null},{sendingAt:{lte:new Date(now.getTime()-DAY)}}]},data:{email:d.email,approvedAt:now,sendingAt:null}});
  if(!updated.count)throw new ConflictException("Request in progress; try again later");
  return {ok:true};
 }
 @Get("recovery-status") recoveryStatus(){return {available:mailReady()};}
 @Post("forgot-password") @Throttle({default:{limit:5,ttl:300000}}) async forgotPassword(@Body() raw:unknown){
  const {email,lang}=parse(forgotSchema,raw);
  if(!mailReady())throw new ServiceUnavailableException("Password recovery is temporarily unavailable");
  // Return the same response regardless of account existence or Google-only login.
  // Railway is a persistent Node service; do not expose mail delivery timing to clients.
  void this.issueReset(email,lang).catch(()=>console.warn("Password recovery request failed"));
  return {ok:true};
 }
 private async issueReset(email:string,lang:Language){
  const u=await this.db.user.findUnique({where:{email},select:{id:true,passwordHash:true,sessionVersion:true}});
  if(!u?.passwordHash)return;
  const now=new Date(),code=newResetCode(),digest=resetDigest(email,code);
  const updated=await this.db.user.updateMany({where:{id:u.id,passwordHash:u.passwordHash,sessionVersion:u.sessionVersion,OR:[{passwordResetRequestedAt:null},{passwordResetRequestedAt:{lte:new Date(now.getTime()-RESET_COOLDOWN_MS)}}]},data:{passwordResetHash:digest,passwordResetExpiresAt:new Date(now.getTime()+RESET_MINUTES*60000),passwordResetRequestedAt:now}});
  if(!updated.count)return;
  if(!await sendMail(email,resetMessage(code,lang))){
   // Do not leave a working but undelivered code or invalidate a newer request.
   await this.db.user.updateMany({where:{id:u.id,passwordResetHash:digest},data:{passwordResetHash:null,passwordResetExpiresAt:null}});
  }
 }
 @Post("reset-password") @Throttle({default:{limit:8,ttl:300000}}) async resetPassword(@Body() raw:unknown){
  const {email,code,password}=parse(resetSchema,raw);
  const digest=resetDigest(email,code);
  const u=await this.db.user.findFirst({where:{email,passwordHash:{not:null},passwordResetHash:digest,passwordResetExpiresAt:{gt:new Date()}},select:{id:true,sessionVersion:true}});
  if(!u)throw new UnauthorizedException("Invalid or expired recovery code");
  const passwordHash=await hashPassword(password);
  const out=await this.db.user.updateMany({where:{id:u.id,sessionVersion:u.sessionVersion,passwordHash:{not:null},passwordResetHash:digest,passwordResetExpiresAt:{gt:new Date()}},data:{passwordHash,sessionVersion:{increment:1},passwordResetHash:null,passwordResetExpiresAt:null}});
  if(!out.count)throw new UnauthorizedException("Invalid or expired recovery code");
  return {ok:true};
 }
 @Post("delete-challenge") @UseGuards(AuthGuard) async deleteChallenge(@Req() req:AuthReq){
  const u=await this.db.user.findUnique({where:{id:req.userId},select:{googleSub:true}});
  if(!u?.googleSub)throw new BadRequestException("Google verification is unavailable for this account");
  const nonce=randomBytes(24).toString("hex");
  const challenge=await this.jwt.signAsync({sub:req.userId,ver:req.sessionVersion,nonce},{audience:"recurivo-account-delete",expiresIn:"5m"});
  return {nonce,challenge};
 }
 @Delete("me") @UseGuards(AuthGuard) async deleteMe(@Req() req:AuthReq,@Body() raw:unknown){
  const d=parse(deleteAccountSchema,raw),u=await this.db.user.findUnique({where:{id:req.userId}});
  if(!u||u.sessionVersion!==req.sessionVersion)throw new UnauthorizedException();
  if(d.method==="password"){
   if(!u.passwordHash||!await verifyPassword(d.password,u.passwordHash))throw new UnauthorizedException("Current password is incorrect");
  }else{
   const audience=process.env.GOOGLE_CLIENT_ID;if(!audience||!u.googleSub)throw new BadRequestException("Google verification is unavailable for this account");
   try{
    const c=await this.jwt.verifyAsync(d.challenge,{algorithms:["HS256"],issuer:"recurivo",audience:"recurivo-account-delete"});
    if(c.sub!==u.id||c.ver!==u.sessionVersion)throw new Error();
    const p=(await new OAuth2Client(audience).verifyIdToken({idToken:d.credential,audience})).getPayload();
    if(!validGoogleDeletionIdentity(p,u.googleSub,c.nonce))throw new Error();
   }catch{throw new UnauthorizedException("Google verification failed or expired");}
  }
  // Foreign keys cascade to every subscription, charge and payment method; no soft-delete record.
  const out=await this.db.user.deleteMany({where:{id:u.id,sessionVersion:u.sessionVersion}});
  if(!out.count)throw new ConflictException("Account changed; sign in again");
  return {ok:true};
 }
 @Post("consent") @UseGuards(AuthGuard) async consent(@Req() req:AuthReq,@Body() raw:unknown){const {version}=parse(z.object({version:z.literal(LEGAL_VERSION),accepted:z.literal(true)}).strict(),raw);const u=await this.db.user.updateMany({where:{id:req.userId},data:{legalVersion:version,legalAcceptedAt:new Date()}});if(!u.count)throw new UnauthorizedException();return {legalVersion:version};}
}
@ApiBearerAuth() @UseGuards(AuthGuard) @Controller("subscriptions")
class SubscriptionController{
 constructor(@Inject(DB) private db:DB){}
 @Get() list(@Req() r:AuthReq){return this.db.subscription.findMany({where:{userId:r.userId},include:{paymentMethod:{select:{id:true,label:true,kind:true,last4:true}},charges:{orderBy:{chargedAt:"desc"}}},orderBy:{nextCharge:"asc"}});}
 private async method(userId:string,id?:string|null){if(id&&!await this.db.paymentMethod.findFirst({where:{id,userId}}))throw new BadRequestException("Unknown payment method");}
 @Post() async create(@Req() r:AuthReq,@Body() raw:unknown){const d=parse(subscriptionSchema,raw);await this.method(r.userId,d.paymentMethodId);return this.db.subscription.create({data:{...d,nextCharge:new Date(d.nextCharge),manageUrl:d.manageUrl||null,userId:r.userId}});}
 @Put(":id") async update(@Req() r:AuthReq,@Param("id") id:string,@Body() raw:unknown){const d=parse(subscriptionSchema,raw);await this.method(r.userId,d.paymentMethodId);const out=await this.db.subscription.updateMany({where:{id,userId:r.userId},data:{...d,nextCharge:new Date(d.nextCharge),manageUrl:d.manageUrl||null,paymentMethodId:d.paymentMethodId||null}});if(!out.count)throw new NotFoundException();return {ok:true};}
 @Delete(":id") async remove(@Req() r:AuthReq,@Param("id") id:string){const out=await this.db.subscription.deleteMany({where:{id,userId:r.userId}});if(!out.count)throw new NotFoundException();return {ok:true};}
 @Post(":id/charges") async charge(@Req() r:AuthReq,@Param("id") id:string,@Body() raw:unknown){const d=parse(chargeSchema,raw);const sub=await this.db.subscription.findFirst({where:{id,userId:r.userId}});if(!sub)throw new NotFoundException();return this.db.charge.create({data:{...d,chargedAt:new Date(d.chargedAt),subscriptionId:id,currency:sub.currency,expectedAmount:expectedCharge(sub)}});}
 @Put(":id/charges/scheduled/:day") async scheduledCharge(@Req() r:AuthReq,@Param("id") id:string,@Param("day") day:string,@Body() raw:unknown){
  const d=parse(chargeSchema,raw),scheduled=parse(dateOnly,day);const sub=await this.db.subscription.findFirst({where:{id,userId:r.userId}});if(!sub)throw new NotFoundException();
  const key=scheduledChargeId(sub.id,scheduled);
  return this.db.charge.upsert({where:{id:key},create:{id:key,...d,chargedAt:new Date(d.chargedAt),subscriptionId:id,currency:sub.currency,expectedAmount:expectedCharge(sub)},update:{...d,chargedAt:new Date(d.chargedAt)}});
 }
 @Put(":id/charges/:chargeId") async editCharge(@Req() r:AuthReq,@Param("id") id:string,@Param("chargeId") chargeId:string,@Body() raw:unknown){
  const d=parse(chargeSchema,raw);const result=await this.db.charge.updateMany({where:{id:chargeId,subscriptionId:id,subscription:{userId:r.userId}},data:{...d,chargedAt:new Date(d.chargedAt)}});if(!result.count)throw new NotFoundException();return {ok:true};
 }
}
@ApiBearerAuth() @UseGuards(AuthGuard) @Controller("payment-methods")
class MethodController{
 constructor(@Inject(DB) private db:DB){}
 @Get() list(@Req() r:AuthReq){return this.db.paymentMethod.findMany({where:{userId:r.userId},orderBy:{createdAt:"desc"}});}
 @Post() create(@Req() r:AuthReq,@Body() raw:unknown){const d=parse(methodSchema,raw);return this.db.paymentMethod.create({data:{...d,last4:d.last4||null,userId:r.userId}});}
 @Delete(":id") async remove(@Req() r:AuthReq,@Param("id") id:string){const out=await this.db.paymentMethod.deleteMany({where:{id,userId:r.userId}});if(!out.count)throw new NotFoundException();return {ok:true};}
}
@ApiBearerAuth() @UseGuards(AuthGuard) @Controller("insights")
class InsightsController {
 constructor(@Inject(DB) private db:DB){}
 private async own(userId:string,id:string){const s=await this.db.subscription.findFirst({where:{id,userId}});if(!s)throw new NotFoundException();return s;}
 @Get() async list(@Req() r:AuthReq){
  const [reviews,savings,periods]=await Promise.all([
   this.db.usageReview.findMany({where:{subscription:{userId:r.userId}},orderBy:{month:"desc"}}),
   this.db.savingsEntry.findMany({where:{userId:r.userId},orderBy:[{month:"desc"},{createdAt:"desc"}]}),
   this.db.sharedPeriod.findMany({where:{subscription:{userId:r.userId}},orderBy:{period:"desc"}})
  ]);return {reviews,savings,periods};
 }
 @Put("reviews/:id") async review(@Req() r:AuthReq,@Param("id") id:string,@Body() raw:unknown){
  const d=parse(reviewSchema,raw);await this.own(r.userId,id);
  return this.db.usageReview.upsert({where:{subscriptionId_month:{subscriptionId:id,month:d.month}},create:{subscriptionId:id,...d},update:{usage:d.usage}});
 }
 @Post("savings") async createSaving(@Req() r:AuthReq,@Body() raw:unknown){
  const d=parse(savingSchema,raw);return this.db.savingsEntry.create({data:{...d,userId:r.userId}});
 }
 @Delete("savings/:id") async deleteSaving(@Req() r:AuthReq,@Param("id") id:string){const out=await this.db.savingsEntry.deleteMany({where:{id,userId:r.userId}});if(!out.count)throw new NotFoundException();return {ok:true};}
 @Delete("shared/:id/:period") async deleteShared(@Req() r:AuthReq,@Param("id") id:string,@Param("period") period:string){
  const day=parse(dateOnly,period);const out=await this.db.sharedPeriod.deleteMany({where:{subscriptionId:id,period:day,subscription:{userId:r.userId}}});
  if(!out.count)throw new NotFoundException();return {ok:true};
 }
 @Put("shared/:id") async shared(@Req() r:AuthReq,@Param("id") id:string,@Body() raw:unknown){
  const d=parse(periodSchema,raw),s=await this.own(r.userId,id);
  const old=await this.db.sharedPeriod.findUnique({where:{subscriptionId_period:{subscriptionId:id,period:d.period}}});
  const mode=old?.mode||s.shareMode, currency=old?.currency||s.currency;
  if(mode!=="OWNER"&&mode!=="MEMBER")throw new BadRequestException("Not a shared subscription");
  const count=old&&Array.isArray(old.rows)?old.rows.length:mode==="OWNER"?Math.max(1,s.shareCount-1):1;
  if(!validPeriodRows(d.rows,currency,count))throw new BadRequestException("Invalid contribution rows");
  return this.db.sharedPeriod.upsert({where:{subscriptionId_period:{subscriptionId:id,period:d.period}},create:{subscriptionId:id,period:d.period,currency,mode,rows:d.rows},update:{rows:d.rows}});
 }
}
@Controller("health") class HealthController{@Get() health(){return {status:"ok"};}}
@Module({imports:[JwtModule.register({secret:requiredSecret(process.env.JWT_SECRET),signOptions:{expiresIn:"2h",issuer:"recurivo",audience:"recurivo-web",algorithm:"HS256"}}),ThrottlerModule.forRoot([{ttl:60000,limit:120}])],controllers:[HealthController,AuthController,SubscriptionController,MethodController,InsightsController],providers:[DB,AuthGuard,{provide:APP_GUARD,useClass:ThrottlerGuard}]})
class AppModule{}
async function bootstrap(){const app=await NestFactory.create(AppModule);app.use(helmet());app.enableCors({origin:(process.env.WEB_ORIGIN||"http://localhost:5173").split(",").map(x=>x.trim()),methods:["GET","POST","PUT","DELETE","OPTIONS"],allowedHeaders:["Content-Type","Authorization"]});app.setGlobalPrefix("api");if(process.env.NODE_ENV!=="production"){const config=new DocumentBuilder().setTitle("Recurivo API").setVersion("0.1").addBearerAuth().build();SwaggerModule.setup("docs",app,SwaggerModule.createDocument(app,config));}app.enableShutdownHooks();await app.listen(Number(process.env.PORT||3000),"0.0.0.0");}
void bootstrap();
