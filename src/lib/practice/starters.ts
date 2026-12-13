import type { Lang } from "./judge";

/** Starter code: reads the input, leaves the interesting part to the visitor. */
export const STARTERS: Record<Lang, string> = {
  cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int n, q;
    cin >> n >> q;
    vector<int> a(n);
    for (int &x : a) cin >> x;

    while (q--) {
        int l, r;
        cin >> l >> r;
        // Print the sum of a[l..r] (1-indexed).
    }
    return 0;
}
`,
  c: `#include <stdio.h>

int a[100000];

int main(void) {
    int n, q;
    scanf("%d %d", &n, &q);
    for (int i = 0; i < n; i++) scanf("%d", &a[i]);

    while (q--) {
        int l, r;
        scanf("%d %d", &l, &r);
        // Print the sum of a[l..r] (1-indexed).
    }
    return 0;
}
`,
  java: `import java.io.*;
import java.util.*;

// Keep the class name Main.
public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer st = new StringTokenizer(in.readLine());
        int n = Integer.parseInt(st.nextToken());
        int q = Integer.parseInt(st.nextToken());

        int[] a = new int[n];
        st = new StringTokenizer(in.readLine());
        for (int i = 0; i < n; i++) a[i] = Integer.parseInt(st.nextToken());

        StringBuilder out = new StringBuilder();
        for (int k = 0; k < q; k++) {
            st = new StringTokenizer(in.readLine());
            int l = Integer.parseInt(st.nextToken());
            int r = Integer.parseInt(st.nextToken());
            // Append the sum of a[l..r] (1-indexed) to out, then a newline.
        }
        System.out.print(out);
    }
}
`,
  python: `import sys

def main():
    data = sys.stdin.buffer.read().split()
    n, q = int(data[0]), int(data[1])
    a = list(map(int, data[2:2 + n]))

    out = []
    pos = 2 + n
    for _ in range(q):
        l, r = int(data[pos]), int(data[pos + 1])
        pos += 2
        # Add the sum of a[l..r] (1-indexed) to out.

    print("\\n".join(map(str, out)))

main()
`,
};
