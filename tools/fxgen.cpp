// hedera 효과 텍스처 생성기 (C++): 연기 / 불꽃 / 불똥을 프랙탈 노이즈로 구워 PNG로 저장한다.
// 빌드: g++ -O2 -o fxgen fxgen.cpp   실행: ./fxgen <출력폴더>
#include <cstdio>
#include <cmath>
#include <cstdint>
#include <vector>
#include <string>
using namespace std;
static uint32_t hsh(int x,int y,int s){uint32_t h=x*374761393u+y*668265263u+s*2147483647u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static float rnd2(int x,int y,int s){return (hsh(x,y,s)&0xffff)/65535.f;}
static float vnoise(float x,float y,int s,int per){int xi=floor(x),yi=floor(y);float fx=x-xi,fy=y-yi;fx=fx*fx*(3-2*fx);fy=fy*fx*0+fy*fy*(3-2*fy);
  auto g=[&](int a,int b){a=((a%per)+per)%per;b=((b%per)+per)%per;return rnd2(a,b,s);};
  float a=g(xi,yi),b=g(xi+1,yi),c=g(xi,yi+1),d=g(xi+1,yi+1);return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy;}
static float fbm(float x,float y,int s,int oct=6,float base=4){float v=0,a=.5,f=base;float tot=0;for(int i=0;i<oct;i++){v+=a*vnoise(x*f,y*f,s+i*17,(int)f);tot+=a;a*=.5;f*=2;}return v/tot;}
// 도메인 워핑으로 소용돌이치는 연기 결을 만든다
static float warped(float x,float y,int s){float qx=fbm(x,y,s,5,3),qy=fbm(x+.37,y+.71,s+5,5,3);return fbm(x+1.6*(qx-.5),y+1.6*(qy-.5),s+9,6,3);}
static uint32_t crc_t[256];
static void crcinit(){for(uint32_t n=0;n<256;n++){uint32_t c=n;for(int k=0;k<8;k++)c=c&1?0xedb88320u^(c>>1):c>>1;crc_t[n]=c;}}
static uint32_t crc(const uint8_t*b,size_t n,uint32_t c=0xffffffffu){for(size_t i=0;i<n;i++)c=crc_t[(c^b[i])&255]^(c>>8);return c;}
static void be32(vector<uint8_t>&v,uint32_t x){for(int i=3;i>=0;i--)v.push_back(x>>(i*8));}
static void chunk(FILE*f,const char*t,const vector<uint8_t>&d){vector<uint8_t> o;be32(o,d.size());fwrite(o.data(),1,4,f);vector<uint8_t> b(t,t+4);b.insert(b.end(),d.begin(),d.end());fwrite(b.data(),1,b.size(),f);vector<uint8_t> c;be32(c,crc(b.data(),b.size())^0xffffffffu);fwrite(c.data(),1,4,f);}
static void writePng(const string&p,int w,int h,const vector<uint8_t>&rgba){
  crcinit();FILE*f=fopen(p.c_str(),"wb");const uint8_t sig[8]={137,80,78,71,13,10,26,10};fwrite(sig,1,8,f);
  vector<uint8_t> ih;be32(ih,w);be32(ih,h);ih.push_back(8);ih.push_back(6);ih.push_back(0);ih.push_back(0);ih.push_back(0);chunk(f,"IHDR",ih);
  vector<uint8_t> raw;for(int y=0;y<h;y++){raw.push_back(0);raw.insert(raw.end(),rgba.begin()+y*w*4,rgba.begin()+(y+1)*w*4);}
  vector<uint8_t> z={0x78,1};size_t pos=0;uint32_t a=1,b=0;for(uint8_t c:raw){a=(a+c)%65521;b=(b+a)%65521;}
  while(pos<raw.size()){size_t n=min<size_t>(65535,raw.size()-pos);z.push_back(pos+n>=raw.size());z.push_back(n&255);z.push_back(n>>8);z.push_back(~n&255);z.push_back((~n>>8)&255);z.insert(z.end(),raw.begin()+pos,raw.begin()+pos+n);pos+=n;}
  be32(z,(b<<16)|a);chunk(f,"IDAT",z);chunk(f,"IEND",{});fclose(f);}
static float sm(float a,float b,float x){float t=fmin(1,fmax(0,(x-a)/(b-a)));return t*t*(3-2*t);}
int main(int argc,char**argv){string out=argc>1?argv[1]:".";
  // ---- 연기: 둥근 덩어리 + 소용돌이 결, 가장자리는 부드럽게 흩어짐 ----
  for(int v=0;v<4;v++){const int N=256;vector<uint8_t> px(N*N*4);
    for(int y=0;y<N;y++)for(int x=0;x<N;x++){float u=x/(float)N,w=y/(float)N,dx=u-.5,dy=w-.5,r=sqrt(dx*dx+dy*dy)*2;
      float n=warped(u,w,v*31+3);float body=1-sm(.15,1.0,r+(n-.5)*.9);float dens=fmax(0,body*(.35+n*1.1)-.1);dens=pow(fmin(1,dens),1.2);
      float shade=.55+.45*n+.12*(-dy);                               // 윗부분이 살짝 밝다
      uint8_t g=(uint8_t)fmin(255,255*shade);size_t i=(y*N+x)*4;px[i]=g;px[i+1]=g;px[i+2]=(uint8_t)(g*.97);px[i+3]=(uint8_t)(255*fmin(1,dens*1.15));}
    writePng(out+"/smoke"+to_string(v)+".png",N,N,px);}
  // ---- 불꽃: 눈물방울 모양, 속 흰색→노랑→주황→붉은 끝, 일렁이는 결 ----
  for(int v=0;v<3;v++){const int W=128,H=256;vector<uint8_t> px(W*H*4);
    for(int y=0;y<H;y++)for(int x=0;x<W;x++){float u=(x/(float)W-.5)*2,t=1-y/(float)H;          // t: 0 아래 ~ 1 위
      float n=fbm(x/(float)W*2,y/(float)H*3,v*13+1,5,2);float wob=(n-.5)*.35*t;
      float width=pow(sin(fmin(1,t*1.05)*3.14159f*.88f),.8f)*(1-t*.55)*.9f+.02f; float d=fabs(u+wob)/fmax(.02,width);
      float a=1-sm(.55,1.0,d);a*=1-sm(.82,1.0,t+ (n-.5)*.2);a*=sm(0,.06,t);
      float core=(1-sm(0,.8,d))*(1-sm(.1,.62,t));float heat=fmin(1,core*1.2+(1-t)*.25*(1-d));
      float r=1,g=.28+.72*heat,b=.04+.9*pow(heat,2.4);size_t i=(y*W+x)*4;
      px[i]=255;px[i+1]=(uint8_t)(255*fmin(1,g));px[i+2]=(uint8_t)(255*fmin(1,b));px[i+3]=(uint8_t)(255*fmin(1,a*1.1));}
    writePng(out+"/flame"+to_string(v)+".png",W,H,px);}
  // ---- 불똥: 작고 날카로운 빛 ----
  {const int N=64;vector<uint8_t> px(N*N*4);for(int y=0;y<N;y++)for(int x=0;x<N;x++){float dx=(x-N/2+.5f)/(N/2),dy=(y-N/2+.5f)/(N/2),r=sqrt(dx*dx+dy*dy);float a=pow(fmax(0,1-r),2.2f);size_t i=(y*N+x)*4;px[i]=255;px[i+1]=(uint8_t)(190+60*a);px[i+2]=(uint8_t)(90+120*a*a);px[i+3]=(uint8_t)(255*a);}writePng(out+"/spark.png",N,N,px);}
  puts("fx 생성 완료");}
