void FindPalEntry(float2 uv, out float palV, out float amount, out float alpha, out float4 debug)
{
const float2 kTexSize = samplerInfo0.xy;
const float2 kInvTexSize = samplerInfo0.zw;
if(kCheapSims)
{
float4 tex;
if(kAllowMip)
tex = tex2D(sourceTex, uv);
else
tex = tex2Dlod(sourceTex, float4(uv, 0, 0));
amount = tex.r;
palV = tex.g;
alpha = tex.a;
debug = float4(0, 0, 0, 0);
return;
}
uv -= 0.5 * kInvTexSize;
float2 mid = fmod(uv, kInvTexSize);
float2 base = uv - mid;
float4 coords = float4(base, base+kInvTexSize);
float4 weightInfo = float4(mid, kInvTexSize - mid);
float4 weightX = float4(weightInfo.xxzz) * kTexSize.x;
float4 weightY = float4(weightInfo.ywyw) * kTexSize.y;
float4 weights = weightX * weightY;
float4 texBB, texBN, texNB, texNN;
if(kAllowMip)
{
texBB = tex2D(sourceTex, coords.xy);
texBN = tex2D(sourceTex, coords.xw);
texNB = tex2D(sourceTex, coords.zy);
texNN = tex2D(sourceTex, coords.zw);
}
else
{
texBB = tex2Dlod(sourceTex, float4(coords.xy, 0, 0));
texBN = tex2Dlod(sourceTex, float4(coords.xw, 0, 0));
texNB = tex2Dlod(sourceTex, float4(coords.zy, 0, 0));
texNN = tex2Dlod(sourceTex, float4(coords.zw, 0, 0));
}
float4 alphas = float4(texNN.a, texNB.a, texBN.a, texBB.a);
float4 pals   = float4(texNN.g, texNB.g, texBN.g, texBB.g);
float4 amts   = float4(texNN.r, texNB.r, texBN.r, texBB.r);
alpha = dot(alphas, weights);
weights = saturate(weights - (1 - alphas));
 float4 cmp1 = weights.xyxy > weights.zwzw ? float4(weights.xy, pals.xy) : float4(weights.zw, pals.zw);

float2 cmp2 = cmp1.x > cmp1.y ? cmp1.xz : cmp1.yw;
float weight = cmp2.x;
float p = cmp2.y;
weights = saturate(weights - (abs(pals - p) * 1024));
weights /= dot(float4(1, 1, 1, 1),weights);
debug = weights;
palV = p;
amount = dot(amts, weights);
}
