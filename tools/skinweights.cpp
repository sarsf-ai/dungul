// hedera 리깅용 스키닝 가중치 계산기 (C++)
// 입력(바이너리): int n, int m, float verts[n*3], float bones[m*7]  (뼈마다 ax ay az bx by bz 반지름)
// 출력(바이너리): int idx[n*4], float w[n*4]   — 정점마다 가장 가까운 뼈 4개와 부드러운 가중치
// 사용: ./skinweights in.bin out.bin [거듭제곱=3]
#include <cstdio>
#include <cmath>
#include <vector>
#include <algorithm>
using namespace std;
int main(int argc, char** argv) {
  if (argc < 3) return 1; float P = argc > 3 ? atof(argv[3]) : 3.f;
  FILE* f = fopen(argv[1], "rb"); int n, m; fread(&n, 4, 1, f); fread(&m, 4, 1, f);
  vector<float> v(n * 3), b(m * 7); fread(v.data(), 4, n * 3, f); fread(b.data(), 4, m * 7, f); fclose(f);
  vector<int> idx(n * 4); vector<float> w(n * 4);
  #pragma omp parallel for
  for (int i = 0; i < n; i++) {
    float px = v[i*3], py = v[i*3+1], pz = v[i*3+2]; vector<pair<float,int>> d(m);
    for (int j = 0; j < m; j++) {
      const float* s = &b[j*7]; float abx = s[3]-s[0], aby = s[4]-s[1], abz = s[5]-s[2];
      float apx = px-s[0], apy = py-s[1], apz = pz-s[2], l2 = abx*abx+aby*aby+abz*abz + 1e-9f;
      float t = fmaxf(0.f, fminf(1.f, (apx*abx+apy*aby+apz*abz) / l2));
      float dx = apx-abx*t, dy = apy-aby*t, dz = apz-abz*t; float dist = sqrtf(dx*dx+dy*dy+dz*dz);
      d[j] = { fmaxf(dist - s[6], 0.f) + 0.004f, j };
    }
    partial_sort(d.begin(), d.begin() + min(4, m), d.end());
    float tot = 0, ww[4] = {0,0,0,0}; int k = min(4, m);
    float d0 = d[0].first;
    for (int j = 0; j < k; j++) { float r = d0 / d[j].first; ww[j] = powf(r, P); if (ww[j] < 0.02f) ww[j] = 0; tot += ww[j]; }
    for (int j = 0; j < 4; j++) { idx[i*4+j] = j < k ? d[j].second : 0; w[i*4+j] = tot > 0 ? ww[j] / tot : (j == 0); }
  }
  f = fopen(argv[2], "wb"); fwrite(idx.data(), 4, n * 4, f); fwrite(w.data(), 4, n * 4, f); fclose(f); return 0;
}
