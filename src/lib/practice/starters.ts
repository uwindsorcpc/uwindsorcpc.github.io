import type { Lang } from "./judge";

/** Starter code: reads the input, leaves the interesting part to the visitor. */
export const STARTERS: Record<Lang, string> = {
  cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int n;
    long long k;
    cin >> n >> k;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;

    // Print YES if two different positions add up to k, otherwise NO.

    return 0;
}
`,
  c: `#include <stdio.h>

long long a[200000];

int main(void) {
    int n;
    long long k;
    scanf("%d %lld", &n, &k);
    for (int i = 0; i < n; i++) scanf("%lld", &a[i]);

    // Print YES if two different positions add up to k, otherwise NO.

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
        long k = Long.parseLong(st.nextToken());

        long[] a = new long[n];
        st = new StringTokenizer(in.readLine());
        for (int i = 0; i < n; i++) a[i] = Long.parseLong(st.nextToken());

        // Print YES if two different positions add up to k, otherwise NO.
    }
}
`,
  python: `import sys

def main():
    data = sys.stdin.buffer.read().split()
    n, k = int(data[0]), int(data[1])
    a = list(map(int, data[2:2 + n]))

    # Print YES if two different positions add up to k, otherwise NO.

main()
`,
};
