#pragma once
double sin(double); double cos(double); double tan(double); double pow(double, double); double exp(double); double log(double); double log2(double); double exp2(double); double tanh(double); double atan(double); double fmod(double, double);
float sinf(float); float cosf(float); float tanf(float); float powf(float, float); float expf(float); float logf(float); float tanhf(float); float exp2f(float); float log2f(float);
#define sqrt __builtin_sqrt
#define sqrtf __builtin_sqrtf
#define floor __builtin_floor
#define floorf __builtin_floorf
#define ceil __builtin_ceil
#define fabs __builtin_fabs
#define fabsf __builtin_fabsf
static inline double round(double x) { return x < 0 ? __builtin_ceil(x - 0.5) : __builtin_floor(x + 0.5); }
static inline long lround(double x) { return (long)round(x); }
static inline long lrint(double x) { return (long)__builtin_rint(x); }
static inline float roundf(float x) { return (float)round(x); }
static inline long lroundf(float x) { return (long)round(x); }
#define M_PI 3.14159265358979323846
