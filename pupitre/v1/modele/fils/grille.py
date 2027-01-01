# Les distances relevées par --probe, en binaire.
import array
def conv(a, b, n):
    v = array.array('f')
    with open(a) as f:
        for l in f:
            if l[0] != '#': v.append(float(l.split(' ', 1)[0]))
    assert len(v) == n, (len(v), n)
    v.tofile(open(b, 'wb'))
conv('g_bas.txt.out', 'bas.f32', 131*107*64)
conv('g_haut.txt.out', 'haut.f32', 137*111*65)
print('ok')
