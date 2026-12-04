vec3 rotateQ(vec4 q, vec3 v)
{
q *= 1.41421356237; // sqrt(2.0);
return v + cross(q.xyz, cross(q.xyz, v) + q.w * v);
}

vec4 unpackAxisAnim(vec4 rot)
{
// quat axis has values from 0 to 254 with 127.0 representing 0
const vec2 kScales = vec2(1.0 / 127.0, 1);
const vec2 kOffsets = vec2(-1,0);
vec4 unpacked = rot * kScales.xxxy + kOffsets.xxxy;
// unpacked.xyz = normalize(unpacked.xyz);  // do we need this or are we good enough?
return unpacked;
}

vec4 unpackTransAngle(vec4 trans)
{
// maximum translation is +/-512, so in 16 bits that is 512 / 32768 = 1 / 64
// maximum rotation 4 rotations (angle is half for easy angle->quat, so slightly over 4*pi)
const vec2 kScales = vec2(1.0 / 64.0, 16.0 / 32768.0);
const vec2 kOffsets = vec2(0, 0);
vec4 unpacked = trans * kScales.xxxy + kOffsets.xxxy;
return unpacked;
}

void animMorphRot(vec4 axisAnim, vec4 centerAngle, inout vec3 pos, inout vec3 normal, inout vec3 tangent, vec4 animTimes)
{
bool kCompressionEnabled = true;
if(kCompressionEnabled)
{
centerAngle = unpackTransAngle(centerAngle);
axisAnim = unpackAxisAnim(axisAnim);
}
// get anim time
int anim = int(axisAnim.w);
float t = animTimes[anim];
// verts with no anim are set to
//    rotAnim = (0,0,0,0)
//    centerAngle = (0,0,0,0)
// this turns into a translation by 0 * animTimes[0] which does nothing
// check trans vs rot
if(dot(axisAnim.xyz,axisAnim.xyz) < 0.5)
{
// translation
pos += centerAngle.xyz * t;
}
else
{
// multiply rotation by t
float halfTheta = centerAngle.w * t;
float s,c;
s=sin(halfTheta);c=cos(halfTheta);
vec4 q = vec4(axisAnim.xyz * s, c);  // axis/angle -> quat
// translate position before rotation
pos -= centerAngle.xyz;
pos = rotateQ(q, pos);
pos += centerAngle.xyz;
// rotate normal and tangent
normal = rotateQ(q, normal);
tangent = rotateQ(q, tangent);
}
}
