// La box : le miroir sourd (spectateur.c) vu de Java (Coeur.java). Un verrou
// autour de chaque appel : le fil du miroir et celui de l'écran y entrent.
// Les heures sont celles de CLOCK_MONOTONIC, comme System.nanoTime.

#include <jni.h>
#include <pthread.h>
#include <string.h>
#include <time.h>

#include "spectateur.h"

static pthread_mutex_t verrou = PTHREAD_MUTEX_INITIALIZER;

static uint64_t maintenant(void)
{
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return (uint64_t)t.tv_sec * 1000000000u + (uint64_t)t.tv_nsec;
}

static jbyteArray octets(JNIEnv *env, const uint8_t *b, int n)
{
    if (n <= 0)
        return NULL;
    jbyteArray a = (*env)->NewByteArray(env, n);
    if (a)
        (*env)->SetByteArrayRegion(env, a, 0, n, (const jbyte *)b);
    return a;
}

static jobjectArray textes(JNIEnv *env, int n, const char *(*texte)(int i, char *tampon))
{
    jclass chaine = (*env)->FindClass(env, "java/lang/String");
    jobjectArray a = (*env)->NewObjectArray(env, n, chaine, NULL);
    char tampon[64];
    for (int i = 0; a && i < n; i++)
    {
        jstring s = (*env)->NewStringUTF(env, texte(i, tampon));
        (*env)->SetObjectArrayElement(env, a, i, s);
        (*env)->DeleteLocalRef(env, s);
    }
    return a;
}

#define FONCTION(type, nom) JNIEXPORT type JNICALL Java_xyz_lazbutton_takotakt_box_Coeur_##nom

FONCTION(void, init)(JNIEnv *env, jclass c, jstring nom, jint id)
{
    const char *n = (*env)->GetStringUTFChars(env, nom, NULL);
    pthread_mutex_lock(&verrou);
    spect_init(n ? n : "Box", (uint16_t)id, maintenant());
    pthread_mutex_unlock(&verrou);
    if (n)
        (*env)->ReleaseStringUTFChars(env, nom, n);
}

FONCTION(void, rejoindre)(JNIEnv *env, jclass c)
{
    pthread_mutex_lock(&verrou);
    spect_rejoindre(maintenant());
    pthread_mutex_unlock(&verrou);
}

FONCTION(void, quitter)(JNIEnv *env, jclass c)
{
    pthread_mutex_lock(&verrou);
    spect_quitter();
    pthread_mutex_unlock(&verrou);
}

FONCTION(jbyteArray, bonjour)(JNIEnv *env, jclass c)
{
    uint8_t r[ENS_TAILLE_MEMBRE];
    pthread_mutex_lock(&verrou);
    int n = spect_bonjour(r);
    pthread_mutex_unlock(&verrou);
    return octets(env, r, n);
}

// Un paquet du chef, arrivé à l'instant : la réponse (null : aucune).
FONCTION(jbyteArray, recevoir)(JNIEnv *env, jclass c, jbyteArray paquet, jint n)
{
    uint64_t arrivee = maintenant();
    static uint8_t b[MIR_PAQUET + 64];
    if (n <= 0 || n > (jint)sizeof(b))
        return NULL;
    (*env)->GetByteArrayRegion(env, paquet, 0, n, (jbyte *)b);
    uint8_t r[ENS_TAILLE_MEMBRE];
    pthread_mutex_lock(&verrou);
    int nr = spect_recevoir(b, n, arrivee, maintenant(), r);
    pthread_mutex_unlock(&verrou);
    return octets(env, r, nr);
}

FONCTION(jboolean, chefMuet)(JNIEnv *env, jclass c)
{
    pthread_mutex_lock(&verrou);
    bool muet = spect_chef_muet(maintenant());
    pthread_mutex_unlock(&verrou);
    return muet;
}

// Les décisions reçues, quatre nombres chacune : l'heure où on l'entend (ns,
// −1 : tout de suite) ; type | a << 8 | b << 16 | c << 24 ; v1 ; v2.
FONCTION(jlongArray, decisions)(JNIEnv *env, jclass c)
{
    static spect_decision_t d[SPECT_FILE];
    pthread_mutex_lock(&verrou);
    int n = spect_decisions(d, SPECT_FILE);
    pthread_mutex_unlock(&verrou);
    if (!n)
        return NULL;
    jlongArray a = (*env)->NewLongArray(env, 4 * n);
    if (!a)
        return NULL;
    jlong *v = (*env)->GetLongArrayElements(env, a, NULL);
    for (int i = 0; i < n; i++)
    {
        v[4 * i] = d[i].date ? (jlong)d[i].ns : -1;
        v[4 * i + 1] = (jlong)(d[i].type | d[i].a << 8 | d[i].b << 16 | (uint32_t)d[i].c << 24);
        v[4 * i + 2] = d[i].v1;
        v[4 * i + 3] = d[i].v2;
    }
    (*env)->ReleaseLongArrayElements(env, a, v, 0);
    return a;
}

// suit, calé, prêt, joue, tempo, impulsion, son heure (ns), projets reçus,
// paquets reçus, sauts, en retard, perdues, aller-retour (µs).
FONCTION(jlongArray, etat)(JNIEnv *env, jclass c)
{
    spect_etat_t e;
    pthread_mutex_lock(&verrou);
    spect_etat(&e, maintenant());
    pthread_mutex_unlock(&verrou);
    jlong v[13] = { e.suit, e.cale, e.pret, e.joue, e.tempo, e.tick, (jlong)e.tick_ns, e.projets,
                    e.recus, e.sauts, e.tard, e.perdues, e.aller_retour_us };
    jlongArray a = (*env)->NewLongArray(env, 13);
    if (a)
        (*env)->SetLongArrayRegion(env, a, 0, 13, v);
    return a;
}

static projet_t copie;      // le projet lu sous le verrou, puis mis en textes

static int voulue;          // la progression dont on lit les accords

static const char *nom_accord(int i, char *t)
{
    accord_nom(&projet_accords(&copie, voulue)[i], t);
    return t;
}

static const char *nom_scene(int i, char *t)
{
    memcpy(t, copie.scenes[i].nom, NOM_SCENE);
    t[NOM_SCENE - 1] = 0;
    return t;
}

static bool copier_projet(void)
{
    pthread_mutex_lock(&verrou);
    const projet_t *p = spect_projet();
    if (p)
        copie = *p;
    pthread_mutex_unlock(&verrou);
    return p != NULL;
}

FONCTION(jstring, projetNom)(JNIEnv *env, jclass c)
{
    if (!copier_projet())
        return NULL;
    copie.nom[NOM_MAX - 1] = 0;
    return (*env)->NewStringUTF(env, copie.nom);
}

// Les noms des accords d'une progression ; une qui n'est pas écrite n'en a pas.
FONCTION(jobjectArray, accords)(JNIEnv *env, jclass c, jint progression)
{
    if (progression < 0 || progression >= NB_PROGRESSIONS || !copier_projet())
        return NULL;
    voulue = progression;
    return textes(env, *projet_nb_accords(&copie, voulue), nom_accord);
}

FONCTION(jobjectArray, scenes)(JNIEnv *env, jclass c)
{
    if (!copier_projet())
        return NULL;
    int n = copie.nb_scenes < 1 ? 1 : (copie.nb_scenes > NB_SCENES ? NB_SCENES : copie.nb_scenes);
    return textes(env, n, nom_scene);
}

// Les canaux MIDI des quatre pistes et de la batterie, puis « un seul
// instrument » (1 : les pistes jouent le son de la première).
FONCTION(jintArray, canaux)(JNIEnv *env, jclass c)
{
    if (!copier_projet())
        return NULL;
    jint v[NB_PISTES + 2];
    for (int t = 0; t < NB_PISTES; t++)
        v[t] = copie.pistes[t].canal & 15;
    v[NB_PISTES] = copie.batterie.canal & 15;
    v[NB_PISTES + 1] = copie.solo ? 1 : 0;
    jintArray a = (*env)->NewIntArray(env, NB_PISTES + 2);
    if (a)
        (*env)->SetIntArrayRegion(env, a, 0, NB_PISTES + 2, v);
    return a;
}

FONCTION(jbyteArray, live)(JNIEnv *env, jclass c)
{
    uint8_t b[SEQ_MIROIR_ETAT];
    pthread_mutex_lock(&verrou);
    const uint8_t *l = spect_live();
    if (l)
        memcpy(b, l, SEQ_MIROIR_ETAT);
    pthread_mutex_unlock(&verrou);
    return l ? octets(env, b, SEQ_MIROIR_ETAT) : NULL;
}
